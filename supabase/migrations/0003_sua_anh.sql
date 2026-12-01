-- =====================================================================
-- Cội Nguồn Việt: làm rõ ảnh thờ bằng AI qua hàng đợi (Khoa chốt 30/11/2026)
--   * Vào app dùng mọi thứ không cần đăng nhập. Chỉ khi bấm "Làm rõ ảnh (AI)" mới mời tạo hồ sơ (Apple / Google / email);
--     tài khoản ẩn danh không dùng được tính năng này.
--   * App KHÔNG gọi thẳng máy sửa ảnh của Khoa. Người dùng gửi ảnh gốc vào kho tạm (bucket 'sua-anh', riêng tư) theo
--     đường dẫn <user_id>/<id việc>/goc.jpg rồi tạo việc ở bảng viec_sua_anh. Máy sửa ảnh (chương trình may-sua-anh trên
--     máy Khoa) tự kết nối ra, nhận việc, sửa, gửi <user_id>/<id việc>/xong.jpg rồi báo xong. Máy tắt / mất điện thì
--     việc nằm chờ, bật lại làm tiếp; đăng nhập, hồ sơ, đếm lượt vẫn chạy vì nằm trên Supabase.
--   * Mỗi tài khoản 10 lượt miễn phí (luot_sua_anh.tong, quản trị viên đổi được). Giao ảnh xong mới trừ lượt: máy lỗi
--     giữa chừng thì người dùng không mất lượt. Việc đang chờ / đang sửa vẫn giữ chỗ, để không gửi quá số lượt còn lại.
--   * Ảnh chỉ nằm tạm: người dùng lấy kết quả về máy, việc lỗi / huỷ quá 1 giờ, hoặc quá 7 ngày thì máy sửa ảnh xoá cả ảnh
--     gốc lẫn kết quả (qua Storage API; Supabase chặn xoá thẳng trong storage.objects bằng SQL).
--   * Máy sửa ảnh dùng khoá bí mật (service_role), chỉ để trên máy đó. Các hàm cho máy chỉ service_role gọi được.
-- =====================================================================

create type public.trang_thai_viec as enum ('cho', 'dang_sua', 'xong', 'loi', 'huy');

-- ---------- Lượt miễn phí ----------
create table public.luot_sua_anh (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tong integer not null default 10 check (tong between 0 and 100000),
  da_dung integer not null default 0 check (da_dung >= 0),
  updated_at timestamptz not null default now()
);
create trigger luot_sua_anh_updated_at before update on public.luot_sua_anh
  for each row execute function public.set_updated_at();
comment on table public.luot_sua_anh is 'Lượt làm rõ ảnh miễn phí của mỗi tài khoản (mặc định 10). Trừ khi giao ảnh xong.';

-- ---------- Hàng đợi ----------
create table public.viec_sua_anh (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  trang_thai public.trang_thai_viec not null default 'cho',
  -- ảnh thờ trên máy người dùng (id trong app) để lần sau mở app gắn kết quả vào đúng ảnh; trống = ảnh chưa lưu
  anh_tho text check (anh_tho is null or char_length(anh_tho) between 1 and 60),
  anh_goc text not null,
  anh_xong text,
  loi text check (loi is null or char_length(loi) <= 300),
  -- địa chỉ nhận thông báo (web push) của máy đã gửi ảnh, để báo khi xong; xoá cùng việc
  bao_toi text check (bao_toi is null or char_length(bao_toi) <= 1024),
  so_lan_thu smallint not null default 0,
  may text,
  -- clock_timestamp: nhiều việc tạo trong cùng một giao dịch vẫn xếp đúng thứ tự
  tao_luc timestamptz not null default clock_timestamp(),
  nhan_luc timestamptz,
  xong_luc timestamptz,
  da_lay_luc timestamptz,
  da_don_luc timestamptz
);
create index viec_sua_anh_cho_idx on public.viec_sua_anh (tao_luc, id) where trang_thai = 'cho';
create index viec_sua_anh_user_idx on public.viec_sua_anh (user_id, tao_luc desc);
create index viec_sua_anh_don_idx on public.viec_sua_anh (tao_luc) where da_don_luc is null;
comment on table public.viec_sua_anh is 'Hàng đợi làm rõ ảnh: app tạo việc, máy sửa ảnh của Khoa nhận và trả kết quả.';

-- ---------- Máy sửa ảnh còn chạy không ----------
create table public.may_sua_anh (
  id text primary key check (char_length(id) between 1 and 60),
  song_luc timestamptz not null default now(),
  phien_ban text check (phien_ban is null or char_length(phien_ban) <= 60)
);
comment on table public.may_sua_anh is 'Mỗi lần máy sửa ảnh hỏi việc là báo còn sống. Lâu quá 3 phút không thấy thì app hiện "máy đang nghỉ".';

-- ---------- Quyền ----------
alter table public.luot_sua_anh enable row level security;
alter table public.viec_sua_anh enable row level security;
alter table public.may_sua_anh enable row level security;

-- Người dùng chỉ ĐỌC lượt và việc của mình. Mọi thay đổi đi qua các hàm bên dưới (không có policy thêm / sửa / xoá).
create policy luot_sua_anh_select_own on public.luot_sua_anh
  for select using (user_id = (select auth.uid()));
create policy viec_sua_anh_select_own on public.viec_sua_anh
  for select using (user_id = (select auth.uid()));
-- may_sua_anh: không ai đọc thẳng; app hỏi qua tinh_hinh_sua_anh() / xem_viec_sua_anh().

-- Tài khoản thật (không phải ẩn danh) mới dùng được.
create or replace function public.la_tai_khoan_that()
returns boolean
language sql
stable
set search_path = public
as $$
  select auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
$$;

-- Hàng lượt của một người (tạo hàng mặc định nếu chưa có). Dùng nội bộ.
create or replace function public.luot_cua(p_user uuid)
returns public.luot_sua_anh
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.luot_sua_anh;
begin
  insert into public.luot_sua_anh (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into r from public.luot_sua_anh where user_id = p_user;
  return r;
end;
$$;

-- Máy sửa ảnh còn chạy không (báo trong 3 phút qua).
create or replace function public.may_dang_chay()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select max(song_luc) from public.may_sua_anh) > now() - interval '3 minutes', false)
$$;

-- ---------- Hàm cho app (người dùng đã đăng nhập) ----------

-- Tình hình của người đang đăng nhập: tổng lượt, đã dùng, đang chờ, còn lại; máy sửa ảnh có đang chạy không.
create or replace function public.tinh_hinh_sua_anh()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  l public.luot_sua_anh;
  dang integer;
begin
  if not public.la_tai_khoan_that() then
    raise exception 'can_ho_so' using errcode = '42501';
  end if;
  l := public.luot_cua(uid);
  select count(*) into dang from public.viec_sua_anh where user_id = uid and trang_thai in ('cho', 'dang_sua');
  return json_build_object(
    'tong', l.tong,
    'da_dung', l.da_dung,
    'dang_cho', dang,
    'con_lai', greatest(l.tong - l.da_dung - dang, 0),
    'may_song', public.may_dang_chay()
  );
end;
$$;

-- Tạo việc sau khi đã gửi ảnh gốc lên <uid>/<p_id>/goc.jpg. Gọi lại với cùng p_id thì trả về việc đã có.
-- Lỗi (message): can_ho_so, chua_co_anh, het_luot, cho_nhieu (đang có 3 ảnh chờ).
create or replace function public.tao_viec_sua_anh(p_id uuid, p_anh_tho text default null, p_bao_toi text default null)
returns public.viec_sua_anh
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  l public.luot_sua_anh;
  dang integer;
  duong text;
  v public.viec_sua_anh;
begin
  if not public.la_tai_khoan_that() then
    raise exception 'can_ho_so' using errcode = '42501';
  end if;
  select * into v from public.viec_sua_anh where id = p_id;
  if found then
    if v.user_id <> uid then
      raise exception 'trung_ma' using errcode = '23505';
    end if;
    return v;
  end if;
  duong := uid::text || '/' || p_id::text || '/goc.jpg';
  if not exists (select 1 from storage.objects where bucket_id = 'sua-anh' and name = duong) then
    raise exception 'chua_co_anh' using errcode = 'P0002';
  end if;
  -- khoá hàng lượt của người này: hai lần gửi cùng lúc không vượt số lượt
  perform public.luot_cua(uid);
  select * into l from public.luot_sua_anh where user_id = uid for update;
  select count(*) into dang from public.viec_sua_anh where user_id = uid and trang_thai in ('cho', 'dang_sua');
  if l.tong - l.da_dung - dang <= 0 then
    raise exception 'het_luot' using errcode = 'P0001';
  end if;
  if dang >= 3 then
    raise exception 'cho_nhieu' using errcode = 'P0001';
  end if;
  -- chỉ nhận địa chỉ thông báo https; lạ thì bỏ (không báo được thôi, việc vẫn tạo)
  if p_bao_toi is not null and (char_length(p_bao_toi) > 1024 or p_bao_toi !~ '^https://[^\s]+$') then
    p_bao_toi := null;
  end if;
  if p_anh_tho is not null and (char_length(p_anh_tho) not between 1 and 60) then
    p_anh_tho := null;
  end if;
  insert into public.viec_sua_anh (id, user_id, anh_tho, anh_goc, bao_toi)
  values (p_id, uid, p_anh_tho, duong, p_bao_toi)
  returning * into v;
  return v;
end;
$$;

-- Trạng thái một việc của mình: thứ tự trong hàng chờ (0 khi đang sửa / đã xong), ảnh kết quả, lỗi, máy có chạy không.
create or replace function public.xem_viec_sua_anh(p_id uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'id', v.id,
    'trang_thai', v.trang_thai,
    'anh_tho', v.anh_tho,
    'anh_xong', v.anh_xong,
    'loi', v.loi,
    'vi_tri', case when v.trang_thai = 'cho' then (
      select count(*) from public.viec_sua_anh x
      where x.trang_thai = 'cho' and (x.tao_luc, x.id) <= (v.tao_luc, v.id)
    ) else 0 end,
    'may_song', public.may_dang_chay()
  )
  from public.viec_sua_anh v
  where v.id = p_id and v.user_id = auth.uid()
$$;

-- Huỷ việc còn đang chờ (đang sửa thì không huỷ được). Ảnh trong kho để máy sửa ảnh dọn.
create or replace function public.huy_viec_sua_anh(p_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  with u as (
    update public.viec_sua_anh set trang_thai = 'huy', xong_luc = now()
    where id = p_id and user_id = auth.uid() and trang_thai = 'cho'
    returning 1
  )
  select exists (select 1 from u)
$$;

-- Người dùng đã lấy ảnh kết quả về máy: máy sửa ảnh xoá ảnh trong kho ở lần dọn tới.
create or replace function public.da_lay_anh_sua(p_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  with u as (
    update public.viec_sua_anh set da_lay_luc = coalesce(da_lay_luc, now())
    where id = p_id and user_id = auth.uid() and trang_thai = 'xong'
    returning 1
  )
  select exists (select 1 from u)
$$;

-- Gắn địa chỉ nhận thông báo sau khi đã gửi (người dùng vừa bật thông báo lúc đang chờ).
create or replace function public.bao_khi_xong_sua_anh(p_id uuid, p_bao_toi text)
returns boolean
language sql
security definer
set search_path = public
as $$
  with u as (
    update public.viec_sua_anh set bao_toi = p_bao_toi
    where id = p_id and user_id = auth.uid() and trang_thai in ('cho', 'dang_sua')
      and char_length(p_bao_toi) <= 1024 and p_bao_toi ~ '^https://[^\s]+$'
    returning 1
  )
  select exists (select 1 from u)
$$;

-- ---------- Hàm cho máy sửa ảnh (chỉ service_role) ----------

-- Nhận việc cũ nhất đang chờ (nhiều máy cùng chạy cũng không trùng việc). Mỗi lần gọi là báo máy còn sống.
-- Trước khi nhận: việc nhận quá 15 phút chưa xong (máy tắt giữa chừng) thì trả lại hàng chờ, đã thử 3 lần thì báo lỗi;
-- việc chờ quá 7 ngày thì báo lỗi để người dùng gửi lại.
create or replace function public.nhan_viec_sua_anh(p_may text, p_phien_ban text default null)
returns setof public.viec_sua_anh
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.may_sua_anh (id, song_luc, phien_ban) values (p_may, now(), p_phien_ban)
  on conflict (id) do update set song_luc = now(), phien_ban = excluded.phien_ban;

  update public.viec_sua_anh set
    trang_thai = case when so_lan_thu >= 3 then 'loi'::public.trang_thai_viec else 'cho'::public.trang_thai_viec end,
    loi = case when so_lan_thu >= 3 then 'Máy sửa ảnh không xử lý được ảnh này' else loi end,
    xong_luc = case when so_lan_thu >= 3 then now() else xong_luc end,
    nhan_luc = null,
    may = null
  where trang_thai = 'dang_sua' and nhan_luc < now() - interval '15 minutes';

  update public.viec_sua_anh set trang_thai = 'loi', loi = 'Quá 7 ngày máy chưa sửa được, bạn gửi lại nhé', xong_luc = now()
  where trang_thai = 'cho' and tao_luc < now() - interval '7 days';

  return query
  update public.viec_sua_anh v set
    trang_thai = 'dang_sua',
    nhan_luc = now(),
    may = p_may,
    so_lan_thu = v.so_lan_thu + 1
  where v.id = (
    select x.id from public.viec_sua_anh x
    where x.trang_thai = 'cho'
    order by x.tao_luc, x.id
    limit 1
    for update skip locked
  )
  returning v.*;
end;
$$;

-- Sửa xong: ghi ảnh kết quả và trừ một lượt. Trả về false nếu việc không còn ở trạng thái đang sửa (đã bị trả lại, xoá...).
create or replace function public.xong_viec_sua_anh(p_id uuid, p_anh_xong text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.viec_sua_anh;
begin
  select * into v from public.viec_sua_anh where id = p_id and trang_thai = 'dang_sua' for update;
  if not found then
    return false;
  end if;
  if p_anh_xong is distinct from (v.user_id::text || '/' || v.id::text || '/xong.jpg') then
    raise exception 'sai_duong_dan' using errcode = '22023';
  end if;
  update public.viec_sua_anh set trang_thai = 'xong', anh_xong = p_anh_xong, xong_luc = now(), loi = null
  where id = p_id;
  insert into public.luot_sua_anh (user_id, da_dung) values (v.user_id, 1)
  on conflict (user_id) do update set da_dung = public.luot_sua_anh.da_dung + 1;
  return true;
end;
$$;

-- Không sửa được: thử lại (tối đa 3 lần) hoặc báo lỗi. Không trừ lượt. Trả về trạng thái mới, null nếu việc không còn đang sửa.
create or replace function public.loi_viec_sua_anh(p_id uuid, p_loi text, p_thu_lai boolean default true)
returns text
language sql
security definer
set search_path = public
as $$
  update public.viec_sua_anh set
    trang_thai = case when p_thu_lai and so_lan_thu < 3 then 'cho'::public.trang_thai_viec else 'loi'::public.trang_thai_viec end,
    loi = left(coalesce(p_loi, 'Lỗi không rõ'), 300),
    xong_luc = case when p_thu_lai and so_lan_thu < 3 then null else now() end,
    nhan_luc = null,
    may = null
  where id = p_id and trang_thai = 'dang_sua'
  returning trang_thai::text
$$;

-- Việc cần dọn ảnh trong kho: đã lấy về máy, lỗi / huỷ quá 1 giờ, hoặc tạo quá 7 ngày (trừ việc còn chờ / đang sửa).
create or replace function public.viec_can_don_sua_anh(p_gioi_han integer default 50)
returns table (id uuid, user_id uuid, anh_goc text, anh_xong text)
language sql
stable
security definer
set search_path = public
as $$
  select v.id, v.user_id, v.anh_goc, v.anh_xong
  from public.viec_sua_anh v
  where v.da_don_luc is null
    and v.trang_thai not in ('cho', 'dang_sua')
    and (
      v.da_lay_luc is not null
      or (v.trang_thai in ('loi', 'huy') and coalesce(v.xong_luc, v.tao_luc) < now() - interval '1 hour')
      or v.tao_luc < now() - interval '7 days'
    )
  order by v.tao_luc
  limit greatest(1, least(p_gioi_han, 500))
$$;

-- Đã xoá ảnh trong kho của các việc này.
create or replace function public.da_don_sua_anh(p_ids uuid[])
returns integer
language sql
security definer
set search_path = public
as $$
  with u as (
    update public.viec_sua_anh set da_don_luc = now()
    where id = any (p_ids) and da_don_luc is null
    returning 1
  )
  select count(*)::integer from u
$$;

-- Mọi ảnh của một người trong kho tạm (để xoá trước khi xoá tài khoản: Supabase không xoá được tài khoản còn file).
create or replace function public.anh_sua_cua(p_user uuid)
returns table (ten text)
language sql
stable
security definer
set search_path = public, storage
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'sua-anh' and o.name like p_user::text || '/%'
$$;

-- Hàm tự gọi được mặc định cấp cho mọi người: thu lại hết, rồi cấp đúng chỗ.
revoke all on function public.la_tai_khoan_that() from public, anon;
revoke all on function public.luot_cua(uuid) from public, anon, authenticated;
revoke all on function public.may_dang_chay() from public, anon, authenticated;
revoke all on function public.tinh_hinh_sua_anh() from public, anon;
revoke all on function public.tao_viec_sua_anh(uuid, text, text) from public, anon;
revoke all on function public.xem_viec_sua_anh(uuid) from public, anon;
revoke all on function public.huy_viec_sua_anh(uuid) from public, anon;
revoke all on function public.da_lay_anh_sua(uuid) from public, anon;
revoke all on function public.bao_khi_xong_sua_anh(uuid, text) from public, anon;
revoke all on function public.nhan_viec_sua_anh(text, text) from public, anon, authenticated;
revoke all on function public.xong_viec_sua_anh(uuid, text) from public, anon, authenticated;
revoke all on function public.loi_viec_sua_anh(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.viec_can_don_sua_anh(integer) from public, anon, authenticated;
revoke all on function public.da_don_sua_anh(uuid[]) from public, anon, authenticated;
revoke all on function public.anh_sua_cua(uuid) from public, anon, authenticated;

grant execute on function public.la_tai_khoan_that() to authenticated, service_role;
grant execute on function public.tinh_hinh_sua_anh() to authenticated;
grant execute on function public.tao_viec_sua_anh(uuid, text, text) to authenticated;
grant execute on function public.xem_viec_sua_anh(uuid) to authenticated;
grant execute on function public.huy_viec_sua_anh(uuid) to authenticated;
grant execute on function public.da_lay_anh_sua(uuid) to authenticated;
grant execute on function public.bao_khi_xong_sua_anh(uuid, text) to authenticated;
grant execute on function public.luot_cua(uuid) to service_role;
grant execute on function public.may_dang_chay() to service_role;
grant execute on function public.nhan_viec_sua_anh(text, text) to service_role;
grant execute on function public.xong_viec_sua_anh(uuid, text) to service_role;
grant execute on function public.loi_viec_sua_anh(uuid, text, boolean) to service_role;
grant execute on function public.viec_can_don_sua_anh(integer) to service_role;
grant execute on function public.da_don_sua_anh(uuid[]) to service_role;
grant execute on function public.anh_sua_cua(uuid) to service_role;

-- ---------- Kho ảnh tạm ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sua-anh', 'sua-anh', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

-- Người dùng (tài khoản thật) chỉ gửi được ảnh gốc vào thư mục của mình: <user_id>/<id việc>/goc.jpg
create policy sua_anh_gui on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'sua-anh'
    and public.la_tai_khoan_that()
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and storage.filename(name) = 'goc.jpg'
  );

-- Xem / tải ảnh trong thư mục của mình (ảnh gốc, ảnh đã làm rõ). Không có quyền sửa / xoá: máy sửa ảnh dọn.
create policy sua_anh_xem on storage.objects
  for select to authenticated
  using (
    bucket_id = 'sua-anh'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
