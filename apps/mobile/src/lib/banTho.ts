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
  /** bàn dưới chọn lần trước (Gia tiên, Thần Tài, Ông Táo) */
  banDuoi?: BanDuoi;
}

/**
 * Bàn thờ tầng dưới ở Thờ phụng (Khoa chốt 29/11/2026): Gia tiên, Thần Tài (Thần Tài, Thổ Địa), Ông Táo (Táo Quân), chọn qua lại
 * như Thích Ca / Quan Âm. Thần Tài, Ông Táo là tín ngưỡng dân gian, nhà theo Phật hay không theo đạo đều thờ; Công giáo không thờ
 * nên chỉ có Gia tiên. Mỗi bàn thắp hương riêng, khấn riêng.
 */
export type BanDuoi = 'gia-tien' | 'than-tai' | 'ong-tao';
export type BanRieng = Exclude<BanDuoi, 'gia-tien'>;
export const BAN_DUOI: { id: BanDuoi; ten: string }[] = [
  { id: 'gia-tien', ten: 'Gia tiên' },
  { id: 'than-tai', ten: 'Thần Tài' },
  { id: 'ong-tao', ten: 'Ông Táo' },
];
/** Toạ độ trên ảnh hai bàn (ảnh ghép ở src/lib/ban-tho-skin.ts; đo bằng ~/looks/ban_than_tao.py): x theo bề ngang, y theo bề cao;
 *  len, spread, lampR theo bề ngang; ratio = cao / ngang. Gốc nén hương trong lòng bát; đèn kính hai bên. */
export interface BanRiengToaDo {
  ratio: number;
  censer: { x: number; y: number; len: number; spread: number };
  lamps: { x: number; y: number }[];
  lampR: number;
}
export const BAN_RIENG_TOA_DO: Record<BanRieng, BanRiengToaDo> = {
  'than-tai': {
    ratio: 786 / 1024,
    censer: { x: 0.4996, y: 0.5592, len: 0.131, spread: 0.026 },
    lamps: [{ x: 0.2862, y: 0.5727 }, { x: 0.7145, y: 0.5727 }],
    lampR: 0.0551,
  },
  // Ông Táo: đã cắt hai chân kệ (Khoa, 29/11/2026), ảnh dừng ở mép dưới tấm kệ để đặt sát hàng nút như dải bàn gia tiên
  'ong-tao': {
    ratio: 701 / 1024,
    censer: { x: 0.4993, y: 0.6686, len: 0.118, spread: 0.0236 },
    lamps: [{ x: 0.3074, y: 0.6382 }, { x: 0.6926, y: 0.6382 }],
    lampR: 0.0542,
  },
};
export const banDuoiCuaDao = (dao: TonGiao) => (dao === 'cong' ? BAN_DUOI.slice(0, 1) : BAN_DUOI);
export const laBanDuoi = (x: unknown): x is BanDuoi => BAN_DUOI.some((b) => b.id === x);

/**
 * Bàn dưới đang mở. Công giáo: luôn Gia tiên. Hôm nay đã tự chọn thì giữ lựa chọn đó. Hôm nay là ngày giỗ thì mở Gia tiên.
 * Còn lại: bàn chọn lần trước (chưa chọn thì Gia tiên).
 */
export function banDuoiHienTai(a: { dao: TonGiao; daLuu?: BanDuoi; coGio: boolean; chonHomNay?: BanDuoi | null }): BanDuoi {
  if (a.dao === 'cong') return 'gia-tien';
  if (a.chonHomNay) return a.chonHomNay;
  if (a.coGio) return 'gia-tien';
  return a.daLuu ?? 'gia-tien';
}

export const BAN_THO_INITIAL: BanTho = { tuong: 'quan-am', anhTho: [] };
export const MAX_ANH_THO = 12;

export interface GioCuaAnh {
  anh: AnhTho;
  gio: Gio;
  conLai: number;
}

/**
 * Ngày giỗ đã nhập mà chưa gắn với ảnh thờ nào (Khoa 30/11/2026): thêm ảnh thì chọn từ đây để điền sẵn và gắn ảnh vào đúng
 * ngày giỗ đó, không phải gõ lại, không sinh ra ngày giỗ trùng. Giữ thứ tự như trong mục Ngày giỗ.
 */
export function gioChuaCoAnh(anh: AnhTho[], gio: Gio[]): Gio[] {
  const daGan = new Set(anh.map((a) => a.gioId).filter((x): x is string => !!x));
  return gio.filter((g) => !daGan.has(g.id));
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
