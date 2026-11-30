import type { SolarDate } from '@chua/lunar';
import { solarToLunar } from '@chua/lunar';
import { type Gio, type GioSapToi, daysBetween, gioSapToi, solarOfGio } from './gio';

/**
 * Sự kiện gia đình ngoài ngày giỗ (Khoa chốt 29/11/2026): Sinh nhật và Kỷ niệm cưới theo ngày dương; Khác tự đặt tên, chọn âm hay
 * dương. Giỗ vẫn lưu riêng như cũ (gio.ts) vì còn gắn ảnh thờ, văn khấn. Tab Lịch âm gộp cả hai thành một danh sách.
 */
export type LoaiSuKien = 'sinh-nhat' | 'cuoi' | 'khac';

export interface SuKien {
  id: string;
  loai: LoaiSuKien;
  /** Sinh nhật: tên người ("Má"); Kỷ niệm cưới: ("Ba mẹ"); Khác: tên sự kiện ("Ngày về nhà mới") */
  ten: string;
  /** Sinh nhật, Kỷ niệm cưới luôn 'duong'; Khác chọn */
  lich: 'duong' | 'am';
  ngay: number;
  thang: number;
  /** Năm sinh / năm cưới / năm bắt đầu, không bắt buộc: để ghi tròn bao nhiêu tuổi, bao nhiêu năm */
  nam?: number;
  /** Nhắc trước 1 tuần (9:00) */
  nhacTruoc: boolean;
  /** Nhắc sáng hôm đó (7:00) */
  nhacSang: boolean;
}

export const LOAI_SU_KIEN: { key: LoaiSuKien; ten: string }[] = [
  { key: 'sinh-nhat', ten: 'Sinh nhật' },
  { key: 'cuoi', ten: 'Kỷ niệm cưới' },
  { key: 'khac', ten: 'Khác' },
];

const laNamNhuan = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** Số ngày tối đa của tháng dương (tháng 2 tính 29 để ai sinh 29/2 vẫn chọn được). */
export const soNgayThangDuong = (thang: number) => (thang === 2 ? 29 : [4, 6, 9, 11].includes(thang) ? 30 : 31);

/** "Sinh nhật Má", "Kỷ niệm cưới Ba mẹ", Khác: tên tự đặt */
export function tieuDeSuKien(e: Pick<SuKien, 'loai' | 'ten'>): string {
  if (e.loai === 'sinh-nhat') return `Sinh nhật ${e.ten}`;
  if (e.loai === 'cuoi') return `Kỷ niệm cưới ${e.ten}`;
  return e.ten;
}

/** "tròn 60 tuổi", "30 năm", "lần thứ 3" */
export function chuLanThu(loai: LoaiSuKien, lanThu?: number): string | undefined {
  if (!lanThu) return undefined;
  if (loai === 'sinh-nhat') return `tròn ${lanThu} tuổi`;
  if (loai === 'cuoi') return `${lanThu} năm`;
  return `lần thứ ${lanThu}`;
}

/**
 * Lần tới của sự kiện (tính cả hôm nay). Dương lịch: 29/2 mà năm không nhuận thì tính 28/2.
 * Âm lịch: như ngày giỗ (tháng thiếu mà ngày 30 thì lùi về 29).
 */
export function suKienSapToi(e: SuKien, today: SolarDate): GioSapToi | null {
  if (e.lich === 'am') {
    const namAm0 = solarToLunar(today.day, today.month, today.year).year;
    for (const namAm of [namAm0, namAm0 + 1]) {
      const solar = solarOfGio(e.ngay, e.thang, namAm);
      if (!solar) continue;
      const conLai = daysBetween(today, solar);
      if (conLai >= 0) return { solar, namAm, conLai, lanThu: e.nam && namAm - e.nam > 0 ? namAm - e.nam : undefined };
    }
    return null;
  }
  for (const year of [today.year, today.year + 1]) {
    const day = e.thang === 2 && e.ngay === 29 && !laNamNhuan(year) ? 28 : e.ngay;
    const solar = { day, month: e.thang, year };
    const conLai = daysBetween(today, solar);
    if (conLai >= 0) return { solar, namAm: year, conLai, lanThu: e.nam && year - e.nam > 0 ? year - e.nam : undefined };
  }
  return null;
}

/** Một dòng trong mục "Ngày giỗ & sự kiện gia đình" của tab Lịch âm. */
export type MucGiaDinh =
  | { kieu: 'gio'; id: string; tieuDe: string; dongNgay: string; toi: GioSapToi; gio: Gio }
  | { kieu: 'su-kien'; id: string; tieuDe: string; dongNgay: string; toi: GioSapToi; suKien: SuKien };

/** Giỗ và sự kiện gộp lại, gần nhất trước. */
export function sapXepGiaDinh(gio: Gio[], suKien: SuKien[], today: SolarDate): MucGiaDinh[] {
  const out: MucGiaDinh[] = [];
  for (const g of gio) {
    const toi = gioSapToi(g, today);
    if (toi) {
      const dongNgay = `${g.ngay} tháng ${g.thang} âm lịch${toi.lanThu ? ` · lần thứ ${toi.lanThu}` : ''}`;
      out.push({ kieu: 'gio', id: g.id, tieuDe: `Giỗ ${g.ten}`, dongNgay, toi, gio: g });
    }
  }
  for (const e of suKien) {
    const toi = suKienSapToi(e, today);
    if (!toi) continue;
    const ngay = e.lich === 'am' ? `${e.ngay} tháng ${e.thang} âm lịch` : `${e.ngay}/${e.thang} dương lịch`;
    const lan = chuLanThu(e.loai, toi.lanThu);
    out.push({ kieu: 'su-kien', id: e.id, tieuDe: tieuDeSuKien(e), dongNgay: lan ? `${ngay} · ${lan}` : ngay, toi, suKien: e });
  }
  return out.sort((a, b) => a.toi.conLai - b.toi.conLai);
}
