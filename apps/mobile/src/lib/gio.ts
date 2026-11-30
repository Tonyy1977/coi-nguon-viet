import {
  SolarDate,
  addDays,
  daysInLunarMonth,
  jdFromSolar,
  lunarToSolar,
  solarToLunar,
} from '@chua/lunar';
import type { Xung } from './vankhan';

/** Một ngày giỗ do người dùng tự ghi. Lưu ngày/tháng âm, không lưu ngày dương. */
export interface Gio {
  id: string;
  ten: string;
  /** Ngày âm 1..30 */
  ngay: number;
  /** Tháng âm 1..12. Tháng nhuận luôn tính vào tháng thường (tháng đầu). */
  thang: number;
  /** Năm mất, không bắt buộc. Chỉ dùng để đếm giỗ lần thứ mấy. */
  namMat?: number;
  /** Năm sinh, không bắt buộc. Chỉ để điền vào văn khấn. */
  namSinh?: number;
  /** Nhắc trước 1 tuần (7 ngày). */
  nhacTruoc: boolean;
  nhacSang: boolean;
  /** Họ tên đầy đủ để điền vào văn khấn. Không bắt buộc. */
  tenDayDu?: string;
  /** Xưng hô với người này trong văn khấn, nếu khác mặc định. */
  xung?: Xung;
}

/**
 * Ngày dương của giỗ trong một năm âm. Tháng chỉ có 29 ngày mà giỗ ngày 30
 * thì lùi về ngày 29 của năm đó (số đã lưu vẫn là 30).
 */
export function solarOfGio(ngay: number, thang: number, namAm: number): SolarDate | null {
  const dim = daysInLunarMonth(thang, namAm, false);
  if (dim === null) return null;
  return lunarToSolar({ day: Math.min(ngay, dim), month: thang, year: namAm, leap: false });
}

export function daysBetween(a: SolarDate, b: SolarDate): number {
  return jdFromSolar(b.day, b.month, b.year) - jdFromSolar(a.day, a.month, a.year);
}

export interface GioSapToi {
  solar: SolarDate;
  namAm: number;
  conLai: number;
  /** Giỗ lần thứ mấy, nếu biết năm mất */
  lanThu?: number;
}

/** Lần giỗ tới (tính cả hôm nay) của một ngày giỗ. */
export function gioSapToi(g: Gio, today: SolarDate): GioSapToi | null {
  const nowLunar = solarToLunar(today.day, today.month, today.year);
  for (const namAm of [nowLunar.year, nowLunar.year + 1]) {
    const solar = solarOfGio(g.ngay, g.thang, namAm);
    if (!solar) continue;
    const conLai = daysBetween(today, solar);
    if (conLai >= 0) {
      const lanThu = g.namMat ? namAm - g.namMat : undefined;
      return {
        solar,
        namAm,
        conLai,
        lanThu: lanThu !== undefined && lanThu > 0 ? lanThu : undefined,
      };
    }
  }
  return null;
}

/** Sắp theo ngày giỗ gần nhất trước. */
export function sapXepGio(list: Gio[], today: SolarDate): (Gio & { toi: GioSapToi })[] {
  const out: (Gio & { toi: GioSapToi })[] = [];
  for (const g of list) {
    const toi = gioSapToi(g, today);
    if (toi) out.push({ ...g, toi });
  }
  return out.sort((a, b) => a.toi.conLai - b.toi.conLai);
}

export function fmtSolar(d: SolarDate): string {
  const dd = String(d.day).padStart(2, '0');
  const mm = String(d.month).padStart(2, '0');
  return `${dd}/${mm}/${d.year}`;
}

export function thuTrongTuan(d: SolarDate): string {
  const names = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  // JDN % 7: 0 = thứ Hai
  const idx = jdFromSolar(d.day, d.month, d.year) % 7;
  return names[(idx + 1) % 7];
}

export { addDays };
