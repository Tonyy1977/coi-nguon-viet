import { LunarDate, SolarDate, canChiYear, daysInLunarMonth, jdFromSolar, lunarToSolar, solarFromJd, solarToLunar } from '@chua/lunar';
import { fmtSolar, thuTrongTuan } from './gio';

/**
 * Đổi ngày dương sang âm và ngược lại (mục trên cùng tab Lịch âm, Khoa 29/11/2026). Lịch âm tính theo giờ Việt Nam như cả app.
 * Hàm thuần, có test (test/doi-ngay.test.ts).
 */
export type Chieu = 'duong-am' | 'am-duong';
export const NAM_MIN = 1900;
export const NAM_MAX = 2100;

export type KetQuaDoi = { ok: true; duong: SolarDate; am: LunarDate } | { ok: false; loi: string };

const so = (t: string) => (/^\d{1,4}$/.test(t.trim()) ? Number(t.trim()) : NaN);

/** Đủ ba ô và năm trong khoảng tính được; trả số hoặc lỗi để hiện ngay dưới ô. */
function docSo(ngay: string, thang: string, nam: string): { d: number; m: number; y: number } | { loi: string } {
  const d = so(ngay);
  const m = so(thang);
  const y = so(nam);
  if ([d, m, y].some(Number.isNaN)) return { loi: 'Nhập đủ ngày, tháng, năm' };
  if (y < NAM_MIN || y > NAM_MAX) return { loi: `Năm từ ${NAM_MIN} đến ${NAM_MAX}` };
  return { d, m, y };
}

/** Ngày dương có thật không (31/4, 29/2 năm không nhuận... là không). */
export function laNgayDuong(d: number, m: number, y: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const s = solarFromJd(jdFromSolar(d, m, y));
  return s.day === d && s.month === m && s.year === y;
}

/** Năm âm `y` có tháng nhuận là tháng `m` không. */
export const coThangNhuan = (m: number, y: number) => m >= 1 && m <= 12 && lunarToSolar({ day: 1, month: m, year: y, leap: true }) !== null;

export function doiDuongSangAm(ngay: string, thang: string, nam: string): KetQuaDoi {
  const v = docSo(ngay, thang, nam);
  if ('loi' in v) return { ok: false, loi: v.loi };
  if (!laNgayDuong(v.d, v.m, v.y)) return { ok: false, loi: 'Ngày này không có trong lịch dương' };
  const duong = { day: v.d, month: v.m, year: v.y };
  return { ok: true, duong, am: solarToLunar(v.d, v.m, v.y) };
}

export function doiAmSangDuong(ngay: string, thang: string, nam: string, nhuan: boolean): KetQuaDoi {
  const v = docSo(ngay, thang, nam);
  if ('loi' in v) return { ok: false, loi: v.loi };
  if (v.m < 1 || v.m > 12 || v.d < 1 || v.d > 30) return { ok: false, loi: 'Ngày âm từ 1 đến 30, tháng từ 1 đến 12' };
  const leap = nhuan && coThangNhuan(v.m, v.y);
  const duong = lunarToSolar({ day: v.d, month: v.m, year: v.y, leap });
  if (!duong) {
    const soNgay = daysInLunarMonth(v.m, v.y, leap);
    return { ok: false, loi: soNgay ? `Tháng ${v.m}${leap ? ' nhuận' : ''} năm ${canChiYear(v.y)} chỉ có ${soNgay} ngày` : 'Ngày này không có trong lịch âm' };
  }
  return { ok: true, duong, am: { day: v.d, month: v.m, year: v.y, leap } };
}

export type ONhap = { ngay: string; thang: string; nam: string };
type Nhap = { o: ONhap; nhuan: boolean };
const nhapTu = (d: { day: number; month: number; year: number }, nhuan = false): Nhap => ({
  o: { ngay: String(d.day), thang: String(d.month), nam: String(d.year) },
  nhuan,
});

export const doi = (chieu: Chieu, o: ONhap, nhuan: boolean): KetQuaDoi =>
  chieu === 'duong-am' ? doiDuongSangAm(o.ngay, o.thang, o.nam) : doiAmSangDuong(o.ngay, o.thang, o.nam, nhuan);

/** Ô nhập mặc định: hôm nay, theo lịch của chiều đang đổi. */
export function nhapHomNay(chieu: Chieu, today: SolarDate): Nhap {
  if (chieu === 'duong-am') return nhapTu(today);
  const a = solarToLunar(today.day, today.month, today.year);
  return nhapTu(a, a.leap);
}

/** Đổi chiều thì kết quả đang có thành ngày nhập của chiều mới, đổi qua đổi lại không mất ngày. Kết quả đang lỗi thì giữ ô như cũ (null). */
export function nhapSauKhiDoiChieu(kq: KetQuaDoi, chieuMoi: Chieu): Nhap | null {
  if (!kq.ok) return null;
  return chieuMoi === 'am-duong' ? nhapTu(kq.am, kq.am.leap) : nhapTu(kq.duong);
}

/** Chỉ hỏi "tháng nhuận" khi đổi âm sang dương và năm âm đó nhuận đúng tháng đang nhập. */
export function canHoiNhuan(chieu: Chieu, o: ONhap): boolean {
  if (chieu !== 'am-duong') return false;
  const m = so(o.thang);
  const y = so(o.nam);
  return y >= NAM_MIN && y <= NAM_MAX && coThangNhuan(m, y);
}

/** Ô ngày, tháng đã gõ xong chưa để tự nhảy sang ô sau: đủ 2 số, hoặc số đầu đã quá lớn để thêm số nữa (gõ 5 ở ô ngày là ngày 5). */
export const goXong = (t: string, max: number) => t.length >= 2 || (t.length === 1 && Number(t) * 10 > max);
/** Gõ lại đúng số đang bôi đen (ô tháng "2", gõ "2"): chữ không đổi nên Android và web không gọi onChangeText; xét ở phím bấm để vẫn nhảy ô. */
export const goLaiXong = (phim: string, v: string, max: number) => phim === v && goXong(phim, max);

const nghin = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** Cách hôm nay bao lâu: "hôm nay", "ngày mai", "còn 27 ngày", "3 ngày trước". */
export function cachHomNay(s: SolarDate, today: SolarDate): string {
  const n = jdFromSolar(s.day, s.month, s.year) - jdFromSolar(today.day, today.month, today.year);
  if (n === 0) return 'hôm nay';
  if (n === 1) return 'ngày mai';
  if (n === -1) return 'hôm qua';
  return n > 0 ? `còn ${nghin(n)} ngày` : `${nghin(-n)} ngày trước`;
}

/** "21 tháng 10 năm Bính Ngọ", tháng nhuận: "1 tháng 6 nhuận năm Ất Tỵ". */
export const chuAm = (a: LunarDate) => `${a.day} tháng ${a.month}${a.leap ? ' nhuận' : ''} năm ${canChiYear(a.year)}`;
/** "Chủ Nhật, 29/11/2026" */
export const chuDuong = (s: SolarDate) => `${thuTrongTuan(s)}, ${fmtSolar(s)}`;
