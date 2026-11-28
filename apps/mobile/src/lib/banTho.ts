import { SolarDate } from '@chua/lunar';
import { Gio, gioSapToi } from './gio';
import type { TonGiao } from './tonGiao';

/** Các vị thờ ở bàn thờ trên (trên bàn thờ gia tiên), theo tôn giáo. */
export type TuongId = 'thich-ca' | 'quan-am' | 'chua' | 'duc-me' | 'ngu-tu';
/** Thắp hương (lư hương, app vẽ nhang và khói) hay thắp nến (app vẽ ngọn lửa trên tim nến). */
export type CachThap = 'huong' | 'nen';
/** Hào quang: tia sáng xoay (tượng Phật), sáng dịu (Chúa, Đức Mẹ), hoặc không có (Ngũ tự). */
export type HaoQuang = 'tia' | 'diu' | 'khong';

export interface Tuong {
  id: TuongId;
  ten: string;
  dao: TonGiao;
  /** câu hiện dưới ảnh */
  niemHieu: string;
  thap: CachThap;
  haoQuang: HaoQuang;
}

/**
 * Câu dưới ảnh của Công giáo và Ngũ tự là câu tạm, Khoa sẽ sửa lại.
 * Ảnh Chúa, Đức Mẹ, Ngũ tự hiện là ảnh tạm (assets/ban-tho/top_*.webp), chờ bản thiết kế.
 */
export const TUONG: Tuong[] = [
  { id: 'thich-ca', ten: 'Thích Ca', dao: 'phat', niemHieu: 'Nam mô Bổn Sư Thích Ca Mâu Ni Phật (3 lần)', thap: 'huong', haoQuang: 'tia' },
  { id: 'quan-am', ten: 'Quan Âm', dao: 'phat', niemHieu: 'Nam mô Đại Từ Đại Bi Quan Thế Âm Bồ Tát (3 lần)', thap: 'huong', haoQuang: 'tia' },
  { id: 'chua', ten: 'Chúa', dao: 'cong', niemHieu: 'Lạy Chúa Giêsu, xin thương xót chúng con', thap: 'nen', haoQuang: 'diu' },
  { id: 'duc-me', ten: 'Đức Mẹ', dao: 'cong', niemHieu: 'Lạy Mẹ Maria, xin cầu cho chúng con', thap: 'nen', haoQuang: 'diu' },
  { id: 'ngu-tu', ten: 'Ngũ tự', dao: 'khong', niemHieu: 'Kính lạy Ngũ Vị Gia Thần, chư vị Tôn thần trong nhà', thap: 'huong', haoQuang: 'khong' },
];

export const tuongCuaDao = (dao: TonGiao): Tuong[] => TUONG.filter((t) => t.dao === dao);

/** Vị đang thờ ở bàn thờ trên: vị đã chọn lần trước của tôn giáo này, chưa chọn thì vị đầu tiên. */
export function tuongHienTai(bt: Pick<BanTho, 'tuong' | 'chon'>, dao: TonGiao): Tuong {
  const list = tuongCuaDao(dao);
  const id = bt.chon?.[dao] ?? bt.tuong;
  return list.find((t) => t.id === id) ?? list[0];
}

/** Chọn vị thờ: nhớ riêng cho từng tôn giáo. */
export function chonTuong(bt: BanTho, t: Tuong): BanTho {
  return { ...bt, tuong: t.id, chon: { ...bt.chon, [t.dao]: t.id } };
}

/** Ảnh thờ của một người. Ảnh nằm trên máy, chỉ lưu TÊN FILE. */
export interface AnhTho {
  id: string;
  ten: string;
  /** Tên file ảnh trong thư mục của app. Trống nếu chưa có ảnh. */
  tep?: string;
  /** Liên kết với một ngày giỗ đã có */
  gioId?: string;
}

export interface BanTho {
  /** vị chọn gần nhất (bản cũ chỉ có trường này) */
  tuong: TuongId;
  /** vị đã chọn của từng tôn giáo */
  chon?: Partial<Record<TonGiao, TuongId>>;
  anhTho: AnhTho[];
}

export const BAN_THO_INITIAL: BanTho = { tuong: 'quan-am', anhTho: [] };
export const MAX_ANH_THO = 12;

export interface GioCuaAnh {
  anh: AnhTho;
  gio: Gio;
  conLai: number;
}

/** Các ảnh thờ có ngày giỗ trong vòng `trong` ngày tới (0 = chỉ hôm nay), gần nhất trước. */
export function gioCuaAnh(anh: AnhTho[], gio: Gio[], today: SolarDate, trong = 0): GioCuaAnh[] {
  const out: GioCuaAnh[] = [];
  for (const a of anh) {
    if (!a.gioId) continue;
    const g = gio.find((x) => x.id === a.gioId);
    if (!g) continue;
    const toi = gioSapToi(g, today);
    if (toi && toi.conLai <= trong) out.push({ anh: a, gio: g, conLai: toi.conLai });
  }
  return out.sort((x, y) => x.conLai - y.conLai);
}
