-- =====================================================================
-- Cội Nguồn Việt: hai loại việc sửa ảnh thờ (Khoa chốt 30/11/2026)
--   * Làm sáng ảnh (lam_sang): bước sửa tạm chạy ngay trên máy Khoa (kéo sáng tối, làm nét nhẹ). Miễn phí, không giới hạn,
--     không trừ lượt. Vẫn cần hồ sơ như trước (là mồi mời tạo hồ sơ), tối đa 3 ảnh chờ cùng lúc như trước.
--   * Sửa ảnh AI (sua_ai): máy sửa ảnh gửi ảnh qua Runware (Qwen-Image-Edit-2511) để xoá vết trầy, bụi, bóng loá. Mỗi tài
--     khoản 3 lượt miễn phí (luot_sua_anh.tong mặc định 3), giao xong mới trừ như trước. Tài khoản đã có đặt lại 3/3: lượt
--     cũ đều đã tính cho làm sáng, mà làm sáng giờ không tính lượt.
--   * Việc cũ và app bản cũ (không gửi p_loai) là làm sáng. Máy sửa ảnh bản cũ (không gửi p_loai) chỉ nhận việc làm sáng,
--     nên không bao giờ lấy bước sửa tạm làm một ảnh người dùng gửi đi sửa AI rồi trừ lượt.
--   * Máy sửa ảnh báo nó đang nhận những loại nào (may_sua_anh.nhan_loai). Chưa cài khoá Runware, hay hết ngân sách tháng,
--     thì máy chỉ nhận làm sáng; app biết sửa AI có đang chạy không (ai_song) để báo người dùng.
-- =====================================================================

create type public.loai_viec_sua_anh as enum ('lam_sang', 'sua_ai');

alter table public.viec_sua_anh add column loai public.loai_viec_sua_anh not null default 'lam_sang';
comment on column public.viec_sua_anh.loai is 'lam_sang: làm sáng, miễn phí, không trừ lượt; sua_ai: sửa bằng AI (Runware), trừ một lượt khi giao xong.';

alter table public.may_sua_anh add column nhan_loai public.loai_viec_sua_anh[] not null default '{lam_sang}';
comment on column public.may_sua_anh.nhan_loai is 'Loại việc máy này nhận ở lần hỏi việc gần nhất (sửa AI khi đã cài khoá Runware và còn ngân sách).';

alter table public.luot_sua_anh alter column tong set default 3;
update public.luot_sua_anh set tong = 3, da_dung = 0;
comment on table public.luot_sua_anh is 'Lượt sửa ảnh AI miễn phí của mỗi tài khoản (mặc định 3). Trừ khi giao ảnh xong. Làm sáng ảnh không tính lượt.';

-- Máy sửa ảnh còn chạy không (báo trong 3 phút qua). p_loai: chỉ tính máy đang nhận loại việc đó.
drop function public.may_dang_chay();
create function public.may_dang_chay(p_loai public.loai_viec_sua_anh default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select max(m.song_luc) from public.may_sua_anh m
    where p_loai is null or p_loai = any (m.nhan_loai)
  ) > now() - interval '3 minutes', false)
$$;

-- Tình hình của người đang đăng nhập:
--   tong, da_dung, con_lai: lượt sửa ảnh AI (làm sáng không tính lượt); dang_cho: việc sửa AI đang chờ / đang sửa (giữ chỗ
--   lượt); dang_cho_tat_ca: mọi việc đang chờ / đang sửa (tối đa 3); may_song: có máy làm sáng đang chạy; ai_song: có máy
--   nhận sửa AI đang chạy.
create or replace function public.tinh_hinh_sua_anh()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  l public.luot_sua_anh;
  dang_ai integer;
  dang_tat_ca integer;
begin
  if not public.la_tai_khoan_that() then
    raise exception 'can_ho_so' using errcode = '42501';
  end if;
  l := public.luot_cua(uid);
  select count(*) filter (where x.loai = 'sua_ai'), count(*)
    into dang_ai, dang_tat_ca
    from public.viec_sua_anh x
    where x.user_id = uid and x.trang_thai in ('cho', 'dang_sua');
  return json_build_object(
    'tong', l.tong,
    'da_dung', l.da_dung,
    'dang_cho', dang_ai,
    'dang_cho_tat_ca', dang_tat_ca,
    'con_lai', greatest(l.tong - l.da_dung - dang_ai, 0),
    'may_song', public.may_dang_chay('lam_sang'),
    'ai_song', public.may_dang_chay('sua_ai')
  );
end;
$$;

-- Tạo việc sau khi đã gửi ảnh gốc lên <uid>/<p_id>/goc.jpg. Gọi lại với cùng p_id thì trả về việc đã có.
-- p_loai: 'lam_sang' (mặc định, miễn phí) hoặc 'sua_ai' (cần còn lượt).
-- Lỗi (message): can_ho_so, sai_loai, chua_co_anh, het_luot (chỉ sửa AI), cho_nhieu (đang có 3 ảnh chờ).
drop function public.tao_viec_sua_anh(uuid, text, text);
create function public.tao_viec_sua_anh(
  p_id uuid,
  p_anh_tho text default null,
  p_bao_toi text default null,
  p_loai text default 'lam_sang'
)
returns public.viec_sua_anh
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  l public.luot_sua_anh;
  v_loai public.loai_viec_sua_anh;
  dang_ai integer;
  dang_tat_ca integer;
  duong text;
  v public.viec_sua_anh;
begin
  if not public.la_tai_khoan_that() then
    raise exception 'can_ho_so' using errcode = '42501';
  end if;
  if p_loai is null or p_loai not in ('lam_sang', 'sua_ai') then
    raise exception 'sai_loai' using errcode = '22023';
  end if;
  v_loai := p_loai::public.loai_viec_sua_anh;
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
  -- khoá hàng lượt của người này: hai lần gửi cùng lúc không vượt số lượt, không quá 3 ảnh chờ
  perform public.luot_cua(uid);
  select * into l from public.luot_sua_anh where user_id = uid for update;
  select count(*) filter (where x.loai = 'sua_ai'), count(*)
    into dang_ai, dang_tat_ca
    from public.viec_sua_anh x
    where x.user_id = uid and x.trang_thai in ('cho', 'dang_sua');
  if v_loai = 'sua_ai' and l.tong - l.da_dung - dang_ai <= 0 then
    raise exception 'het_luot' using errcode = 'P0001';
  end if;
  if dang_tat_ca >= 3 then
    raise exception 'cho_nhieu' using errcode = 'P0001';
  end if;
  -- chỉ nhận địa chỉ thông báo https; lạ thì bỏ (không báo được thôi, việc vẫn tạo)
  if p_bao_toi is not null and (char_length(p_bao_toi) > 1024 or p_bao_toi !~ '^https://[^\s]+$') then
    p_bao_toi := null;
  end if;
  if p_anh_tho is not null and (char_length(p_anh_tho) not between 1 and 60) then
    p_anh_tho := null;
  end if;
  insert into public.viec_sua_anh (id, user_id, anh_tho, anh_goc, bao_toi, loai)
  values (p_id, uid, p_anh_tho, duong, p_bao_toi, v_loai)
  returning * into v;
  return v;
end;
$$;

-- Trạng thái một việc của mình. vi_tri: thứ tự trong hàng chờ (0 khi đang sửa / đã xong), tính cả việc sửa AI đứng trước
-- nếu máy sửa AI đang chạy (máy đó làm cả hai loại theo thứ tự gửi). may_song: có máy đang nhận đúng loại việc này.
create or replace function public.xem_viec_sua_anh(p_id uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  with ai as (select public.may_dang_chay('sua_ai') as song)
  select json_build_object(
    'id', v.id,
    'loai', v.loai,
    'trang_thai', v.trang_thai,
    'anh_tho', v.anh_tho,
    'anh_xong', v.anh_xong,
    'loi', v.loi,
    'vi_tri', case when v.trang_thai = 'cho' then (
      select count(*) from public.viec_sua_anh x
      where x.trang_thai = 'cho' and (x.tao_luc, x.id) <= (v.tao_luc, v.id)
        and (x.loai = v.loai or v.loai = 'sua_ai' or ai.song)
    ) else 0 end,
    'may_song', public.may_dang_chay(v.loai)
  )
  from public.viec_sua_anh v, ai
  where v.id = p_id and v.user_id = auth.uid()
$$;

-- Nhận việc cũ nhất đang chờ trong các loại máy này nhận (p_loai; máy bản cũ không gửi thì chỉ làm sáng). Mỗi lần gọi là báo
-- máy còn sống và đang nhận loại nào. Trả lại việc treo / báo lỗi việc quá hạn như trước.
drop function public.nhan_viec_sua_anh(text, text);
create function public.nhan_viec_sua_anh(
  p_may text,
  p_phien_ban text default null,
  p_loai text[] default array['lam_sang']
)
returns setof public.viec_sua_anh
language plpgsql
security definer
set search_path = public
as $$
declare
  ds public.loai_viec_sua_anh[];
begin
  ds := coalesce(p_loai, array['lam_sang'])::public.loai_viec_sua_anh[]; -- tên loại sai thì báo lỗi luôn
  insert into public.may_sua_anh (id, song_luc, phien_ban, nhan_loai) values (p_may, now(), p_phien_ban, ds)
  on conflict (id) do update set song_luc = now(), phien_ban = excluded.phien_ban, nhan_loai = excluded.nhan_loai;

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
    where x.trang_thai = 'cho' and x.loai = any (ds)
    order by x.tao_luc, x.id
    limit 1
    for update skip locked
  )
  returning v.*;
end;
$$;

-- Sửa xong: ghi ảnh kết quả; việc sửa AI thì trừ một lượt (làm sáng không trừ). Trả về false nếu việc không còn đang sửa.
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
  if v.loai = 'sua_ai' then
    insert into public.luot_sua_anh (user_id, da_dung) values (v.user_id, 1)
    on conflict (user_id) do update set da_dung = public.luot_sua_anh.da_dung + 1;
  end if;
  return true;
end;
$$;

-- Hàm mới tạo được cấp mặc định cho mọi người: thu lại, rồi cấp đúng chỗ (hàm sửa lại bằng create or replace giữ quyền cũ).
revoke all on function public.may_dang_chay(public.loai_viec_sua_anh) from public, anon, authenticated;
revoke all on function public.tao_viec_sua_anh(uuid, text, text, text) from public, anon;
revoke all on function public.nhan_viec_sua_anh(text, text, text[]) from public, anon, authenticated;
grant execute on function public.may_dang_chay(public.loai_viec_sua_anh) to service_role;
grant execute on function public.tao_viec_sua_anh(uuid, text, text, text) to authenticated;
grant execute on function public.nhan_viec_sua_anh(text, text, text[]) to service_role;
