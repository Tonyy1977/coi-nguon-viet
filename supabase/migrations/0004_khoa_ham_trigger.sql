-- =====================================================================
-- Cội Nguồn Việt: hàm tạo hồ sơ khi có tài khoản mới chỉ chạy như trigger (30/11/2026)
--   Supabase mặc định cho anon / authenticated gọi mọi hàm trong schema public qua /rest/v1/rpc/...; handle_new_user là
--   hàm security definer của trigger trên auth.users, không có lý do gọi thẳng (trình kiểm tra bảo mật của Supabase báo).
--   Trigger vẫn chạy: Postgres chỉ xét quyền EXECUTE lúc tạo trigger, không xét lúc trigger chạy.
--   Các hàm security definer còn lại cố ý cho gọi: is_temple_member (chính sách RLS dùng, chỉ cho biết người đang gọi có
--   phải thành viên chùa không), attendance_count (chỉ trả số tổng), các hàm làm rõ ảnh (tự kiểm auth.uid() bên trong),
--   thong_ke_ho_so_admin (tự kiểm quản trị viên).
-- =====================================================================

revoke all on function public.handle_new_user() from public, anon, authenticated;
