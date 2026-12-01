-- =====================================================================
-- Cội Nguồn Việt: sửa ảnh AI chạy ngay trên card của máy sửa ảnh (Khoa chốt 30/11/2026)
--   * Bỏ Runware (đỡ tốn phí): máy sửa ảnh chạy Qwen-Image-Edit-2511 trên card RTX 6000 Ada của Khoa.
--   * Mỗi tài khoản 10 lượt sửa ảnh AI (mặc định 10; tài khoản đang ít hơn 10 thì nâng lên 10, lượt đã dùng giữ nguyên).
--     Làm sáng vẫn miễn phí, không giới hạn.
--   * Sửa AI trên card mất vài phút một ảnh, làm sáng vài giây: máy làm hết việc làm sáng đang chờ rồi mới tới sửa AI (mỗi
--     loại theo thứ tự gửi), thứ tự chờ (vi_tri) tính trong từng loại.
--   * Trong lúc nạp mô hình / sửa một ảnh lâu, máy báo "còn chạy" (bao_song_may_sua_anh) để app không báo máy đang nghỉ.
--   * Máy trả việc về hàng chờ vì máy (card bận, hết bộ nhớ card, máy đang tắt), không phải vì ảnh, thì không tính là một
--     lần thử (loi_viec_sua_anh, p_khong_tinh): ba lần thử chỉ đếm những lần ảnh làm máy lỗi.
-- =====================================================================

alter table public.luot_sua_anh alter column tong set default 10;
update public.luot_sua_anh set tong = 10 where tong < 10;
comment on table public.luot_sua_anh is 'Lượt sửa ảnh AI miễn phí của mỗi tài khoản (mặc định 10). Trừ khi giao ảnh xong. Làm sáng ảnh không tính lượt.';
comment on column public.viec_sua_anh.loai is 'lam_sang: làm sáng, miễn phí, không trừ lượt; sua_ai: sửa bằng AI (Qwen-Image-Edit trên card máy sửa ảnh), trừ một lượt khi giao xong.';
comment on column public.may_sua_anh.nhan_loai is 'Loại việc máy này nhận ở lần hỏi việc gần nhất (sửa AI khi đã cài mô hình và card còn đủ chỗ).';

-- Máy đang làm một việc lâu: báo còn chạy (không nhận thêm việc, không đổi loại việc đang nhận).
create function public.bao_song_may_sua_anh(p_may text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.may_sua_anh set song_luc = now() where id = p_may;
  return found;
end;
$$;

-- Nhận việc: như 0005, nhưng làm sáng (vài giây) đi trước sửa AI (vài phút); trong mỗi loại, việc cũ nhất trước.
create or replace function public.nhan_viec_sua_anh(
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
    order by (x.loai = 'sua_ai'), x.tao_luc, x.id
    limit 1
    for update skip locked
  )
  returning v.*;
end;
$$;

-- Trạng thái một việc của mình. vi_tri: thứ tự trong hàng chờ của loại việc này (0 khi đang sửa / đã xong). may_song: có
-- máy đang nhận đúng loại việc này.
create or replace function public.xem_viec_sua_anh(p_id uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'id', v.id,
    'loai', v.loai,
    'trang_thai', v.trang_thai,
    'anh_tho', v.anh_tho,
    'anh_xong', v.anh_xong,
    'loi', v.loi,
    'vi_tri', case when v.trang_thai = 'cho' then (
      select count(*) from public.viec_sua_anh x
      where x.trang_thai = 'cho' and x.loai = v.loai and (x.tao_luc, x.id) <= (v.tao_luc, v.id)
    ) else 0 end,
    'may_song', public.may_dang_chay(v.loai)
  )
  from public.viec_sua_anh v
  where v.id = p_id and v.user_id = auth.uid()
$$;

-- Báo lỗi một việc đang sửa. p_thu_lai: trả về hàng chờ (thử tối đa 3 lần). p_khong_tinh: trả về hàng chờ vì máy (card bận,
-- máy đang tắt...), không tính lần thử này. Trả về trạng thái mới (cho / loi), null nếu việc không còn đang sửa.
drop function public.loi_viec_sua_anh(uuid, text, boolean);
create function public.loi_viec_sua_anh(
  p_id uuid,
  p_loi text,
  p_thu_lai boolean default true,
  p_khong_tinh boolean default false
)
returns text
language sql
security definer
set search_path = public
as $$
  update public.viec_sua_anh set
    so_lan_thu = case when p_thu_lai and p_khong_tinh then greatest(so_lan_thu - 1, 0) else so_lan_thu end,
    trang_thai = case when p_thu_lai and (p_khong_tinh or so_lan_thu < 3) then 'cho'::public.trang_thai_viec
                      else 'loi'::public.trang_thai_viec end,
    loi = left(coalesce(p_loi, 'Lỗi không rõ'), 300),
    xong_luc = case when p_thu_lai and (p_khong_tinh or so_lan_thu < 3) then null else now() end,
    nhan_luc = null,
    may = null
  where id = p_id and trang_thai = 'dang_sua'
  returning trang_thai::text
$$;

-- Hàm mới tạo được cấp mặc định cho mọi người: thu lại, chỉ máy sửa ảnh (khoá bí mật) gọi được.
revoke all on function public.bao_song_may_sua_anh(text) from public, anon, authenticated;
revoke all on function public.loi_viec_sua_anh(uuid, text, boolean, boolean) from public, anon, authenticated;
grant execute on function public.bao_song_may_sua_anh(text) to service_role;
grant execute on function public.loi_viec_sua_anh(uuid, text, boolean, boolean) to service_role;
