-- =====================================================================
-- Cội Nguồn Việt: hồ sơ theo màn đầu mới, tôn giáo và thống kê (29/11/2026)
--   * Màn đầu chỉ hỏi giới tính, nhóm tuổi (bắt buộc) và tên hiển thị (display_name, không bắt buộc).
--     Nhân vật / xưng hô (xung_ho) app suy ra từ giới tính + nhóm tuổi (apps/mobile/src/lib/hoSo.ts):
--     dưới 35 Anh / Chị, 35–64 Chú / Cô, từ 65 Ông / Bà. Người dùng đổi nhân vật thì CHỈ đổi xung_ho,
--     giới tính và nhóm tuổi đã khai giữ nguyên (thống kê dựa trên hai cột này).
--     Cột avatar cũ (avatar_type) của bản Chùa App không còn dùng.
--   * Tôn giáo: Phật giáo / Công giáo / Khác. 'khong' hiện ra là "Khác" (thờ Ngũ Vị Gia Thần và gia tiên).
--     Người mới mặc định 'khong'. da_chon_dao = đã tự thiết lập tôn giáo chưa: app dùng để hỏi một lần ở
--     Thờ phụng và xác nhận trước khi đổi. Đây chỉ là trạng thái cho giao diện, KHÔNG phải nhóm thống kê.
--   * Pháp danh (Phật giáo), tên thánh (Công giáo): không bắt buộc.
--   * Chùa / nhà thờ đã kết nối vẫn ở bảng follows: chỉ phục vụ đi chùa, đi lễ, không đổi bàn thờ hay văn khấn.
-- =====================================================================

create type public.gioi_tinh as enum ('nam', 'nu');
create type public.nhom_tuoi as enum ('duoi18', '18-24', '25-34', '35-44', '45-54', '55-64', '65+');
create type public.xung_ho as enum ('anh', 'chi', 'chu', 'co', 'ong', 'ba');
create type public.ton_giao as enum ('phat', 'cong', 'khong');

alter table public.profiles
  add column gioi_tinh public.gioi_tinh,
  add column nhom_tuoi public.nhom_tuoi,
  add column xung_ho public.xung_ho,
  add column phap_danh text check (phap_danh is null or char_length(btrim(phap_danh)) between 1 and 30),
  add column ten_thanh text check (ten_thanh is null or char_length(btrim(ten_thanh)) between 1 and 30),
  add column ton_giao public.ton_giao not null default 'khong',
  add column da_chon_dao boolean not null default false;

comment on column public.profiles.ton_giao is 'phat = Phật giáo, cong = Công giáo, khong = Khác (Ngũ Vị Gia Thần). Mặc định Khác.';
comment on column public.profiles.da_chon_dao is
  'Đã tự thiết lập tôn giáo chưa (logic giao diện). Không phải nhóm thống kê: chưa thiết lập thì thống kê tính vào Khác.';

-- ---------- Thống kê hồ sơ (chỉ quản trị viên) ----------
-- Tổng theo giới tính và 7 nhóm tuổi; mỗi nhóm tách số lượng và tỷ lệ Phật giáo / Công giáo / Khác.
--   theo = 'tong'                  : toàn bộ
--          'gioi_tinh'             : từng giới tính
--          'nhom_tuoi'             : từng nhóm tuổi
--          'gioi_tinh_va_nhom_tuoi': từng ô giới tính x nhóm tuổi
--   ty_le_tren_tong                : phần trăm của nhóm trên toàn bộ
--   ty_le_phat_giao / cong_giao / khac: phần trăm trong nhóm đó
-- Người chưa thiết lập tôn giáo (da_chon_dao = false) tính vào Khác dù cột ton_giao đang là gì.
-- Chỉ đếm người đã qua màn đầu (đã có giới tính và nhóm tuổi). Mỗi người là một hàng profiles nên không đếm trùng;
-- view tính trực tiếp nên số liệu tự cập nhật khi người dùng đổi lựa chọn.
create view public.thong_ke_ho_so as
with p as (
  select
    gioi_tinh,
    nhom_tuoi,
    case when da_chon_dao then ton_giao else 'khong'::public.ton_giao end as dao
  from public.profiles
  where gioi_tinh is not null and nhom_tuoi is not null
),
g as (
  select
    case
      when grouping(gioi_tinh) = 0 and grouping(nhom_tuoi) = 0 then 'gioi_tinh_va_nhom_tuoi'
      when grouping(gioi_tinh) = 0 then 'gioi_tinh'
      when grouping(nhom_tuoi) = 0 then 'nhom_tuoi'
      else 'tong'
    end as theo,
    gioi_tinh,
    nhom_tuoi,
    count(*) as so_nguoi,
    count(*) filter (where dao = 'phat') as phat_giao,
    count(*) filter (where dao = 'cong') as cong_giao,
    count(*) filter (where dao = 'khong') as khac
  from p
  group by grouping sets ((), (gioi_tinh), (nhom_tuoi), (gioi_tinh, nhom_tuoi))
)
select
  theo,
  gioi_tinh,
  nhom_tuoi,
  so_nguoi,
  round(100.0 * so_nguoi / nullif(sum(so_nguoi) filter (where theo = 'tong') over (), 0), 1) as ty_le_tren_tong,
  phat_giao,
  round(100.0 * phat_giao / nullif(so_nguoi, 0), 1) as ty_le_phat_giao,
  cong_giao,
  round(100.0 * cong_giao / nullif(so_nguoi, 0), 1) as ty_le_cong_giao,
  khac,
  round(100.0 * khac / nullif(so_nguoi, 0), 1) as ty_le_khac
from g;

comment on view public.thong_ke_ho_so is
  'Thống kê theo giới tính, 7 nhóm tuổi; tách Phật giáo / Công giáo / Khác (chưa thiết lập tôn giáo tính vào Khác).';

-- View chạy bằng quyền chủ view (đọc được mọi hồ sơ, chỉ trả số tổng): không cho anon / người dùng thường đọc thẳng.
revoke all on public.thong_ke_ho_so from anon, authenticated;
grant select on public.thong_ke_ho_so to service_role;

-- Quản trị viên (app_metadata.role = 'admin') xem thống kê từ app qua hàm này.
create or replace function public.thong_ke_ho_so_admin()
returns setof public.thong_ke_ho_so
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Chỉ quản trị viên xem được thống kê' using errcode = '42501';
  end if;
  return query
    select * from public.thong_ke_ho_so t
    order by
      case t.theo when 'tong' then 0 when 'gioi_tinh' then 1 when 'nhom_tuoi' then 2 else 3 end,
      t.gioi_tinh nulls first,
      t.nhom_tuoi nulls first;
end;
$$;
revoke all on function public.thong_ke_ho_so_admin() from public, anon;
grant execute on function public.thong_ke_ho_so_admin() to authenticated;
