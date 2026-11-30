/**
 * Hồ sơ người dùng ở màn đầu: chỉ hỏi giới tính, nhóm tuổi (bắt buộc) và tên hiển thị (không bắt buộc). Nhân vật và cách xưng
 * hô suy ra từ giới tính + nhóm tuổi; đổi lại được ở trang Tôn giáo. Pháp danh (Phật giáo), tên thánh (Công giáo) nhập ở trang
 * Tôn giáo, đều không bắt buộc; không ai bị gắn nhãn "Phật tử", "giáo dân". Hàm thuần, thử được.
 */
import { XUNG_HO, type XungHo } from './theme';
import type { TonGiao } from './tonGiao';

export type GioiTinh = 'nam' | 'nu';
export type NhomTuoi = 'duoi18' | '18-24' | '25-34' | '35-44' | '45-54' | '55-64' | '65+';

export const GIOI_TINH: { key: GioiTinh; label: string }[] = [
  { key: 'nam', label: 'Nam' },
  { key: 'nu', label: 'Nữ' },
];

/** Nhóm tuổi theo chuẩn khảo sát (để thống kê sau này); nhóm cuối chiếm cả hàng. */
export const NHOM_TUOI: { key: NhomTuoi; label: string }[] = [
  { key: 'duoi18', label: 'Dưới 18' },
  { key: '18-24', label: '18–24' },
  { key: '25-34', label: '25–34' },
  { key: '35-44', label: '35–44' },
  { key: '45-54', label: '45–54' },
  { key: '55-64', label: '55–64' },
  { key: '65+', label: 'Từ 65 tuổi trở lên' },
];

/**
 * Nhân vật và xưng hô mặc định: dưới 35 tuổi là Anh / Chị, 35–64 là Chú / Cô, từ 65 là Ông / Bà (Khoa chốt 29/11/2026:
 * ba khoảng tuổi ứng với ba lứa nhân vật thanh niên, trung niên, già).
 */
export function xungHoTheo(g: GioiTinh, t: NhomTuoi): XungHo {
  const tre = t === 'duoi18' || t === '18-24' || t === '25-34';
  const gia = t === '65+';
  if (g === 'nam') return tre ? 'anh' : gia ? 'ong' : 'chu';
  return tre ? 'chi' : gia ? 'ba' : 'co';
}

/** Giới tính suy từ xưng hô: dữ liệu cũ (trước màn đầu mới) chỉ có xưng hô. */
export function gioiTinhCua(x: XungHo | null | undefined): GioiTinh | undefined {
  if (!x) return undefined;
  return x === 'anh' || x === 'chu' || x === 'ong' ? 'nam' : 'nu';
}

export const nhanXungHo = (x: XungHo | null | undefined) => XUNG_HO.find((o) => o.key === x)?.label ?? '';

interface HoSoTen {
  ten: string;
  xungHo: XungHo | null;
  phapDanh?: string;
  tenThanh?: string;
}

/** Tên hiện ở mục Tôi và các chỗ chung: Công giáo có tên thánh thì ghép trước tên; chưa có tên thì hiện theo xưng hô. */
export function tenHienThi(p: HoSoTen, dao: TonGiao): string {
  const thanh = dao === 'cong' ? (p.tenThanh ?? '').trim() : '';
  const s = [thanh, p.ten.trim()].filter(Boolean).join(' ');
  return s || nhanXungHo(p.xungHo) || 'Bạn';
}

/**
 * Tên hiện trong Phật đường: pháp danh (chỉ khi chọn Phật giáo), không có thì như chỗ chung (tên, chưa có tên thì theo xưng
 * hô). Không gắn nhãn "Phật tử": nhiều người chọn đạo hay vào chùa mà chưa chắc theo đạo; người chọn Khác vào chùa thì không
 * có pháp danh (Khoa, 29/11/2026).
 */
export function tenTrongPhatDuong(p: HoSoTen, dao: TonGiao): string {
  return (dao === 'phat' ? (p.phapDanh ?? '').trim() : '') || tenHienThi(p, 'khong');
}
