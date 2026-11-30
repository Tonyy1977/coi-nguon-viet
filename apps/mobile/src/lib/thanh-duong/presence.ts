import type { CharKey } from '@/lib/phat-duong/anims';
import { LOOKS } from '@/lib/presence';

export { mulberry32 } from '@/lib/presence';

/**
 * Người trong Thánh đường online (giả lập như Phật đường; bản thật sẽ dùng Supabase Realtime Presence).
 * Quy tắc khi hai người chọn cùng một chỗ: ai gửi lên máy chủ trước thì được chỗ.
 */
export const NHAN_VAT: CharKey[] = ['anh', 'chi', 'chu', 'co', 'ong', 'ba'];

export interface Occupant {
  nv: CharKey;
  /** màu áo khi ngồi (0 = áo gốc) */
  look: number;
  ten: string;
}

export type KhuSeats = (Occupant | null)[];

export const ROWS = 4;
export const COLS = 8; // 4 chỗ, lối giữa (chỉ vẽ), 4 chỗ
export const SEATS = ROWS * COLS;

// Tên mẫu theo tên thánh: tên nữ chỉ gán cho nhân vật nữ, tên nam cho nhân vật nam.
const TEN_NU = ['Maria Lan', 'Anna Thảo', 'Têrêsa Hương', 'Catarina Mai', 'Maria Hạnh', 'Rosa Liên'];
const TEN_NAM = ['Giuse Hùng', 'Phêrô Minh', 'Phaolô Tuấn', 'Gioan Bảo', 'Martinô Hải', 'Đaminh Khang'];
const TEN_RIENG: Record<CharKey, string[]> = {
  anh: ['Anh Hai'],
  chi: ['Chị Lan'],
  chu: ['Chú Ba'],
  co: ['Cô Út'],
  ong: ['Ông Tám'],
  ba: ['Bà Sáu', 'Bà Năm'],
};
const NU: CharKey[] = ['chi', 'co', 'ba'];

function person(rng: () => number): Occupant {
  const nv = NHAN_VAT[Math.floor(rng() * NHAN_VAT.length)];
  const pool = [...(NU.includes(nv) ? TEN_NU : TEN_NAM), ...TEN_RIENG[nv]];
  return { nv, look: Math.floor(rng() * LOOKS), ten: pool[Math.floor(rng() * pool.length)] };
}

/** Số người ban đầu của từng Khu (mẫu): Khu 1 đầy, Khu 2 gần nửa, Khu 3 trống. */
export const INITIAL_FILL = [SEATS, 16, 0];

export function initialKhu(khu: number, rng: () => number): KhuSeats {
  const seats: KhuSeats = Array.from({ length: SEATS }, () => null);
  const idx = Array.from({ length: SEATS }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  for (const i of idx.slice(0, INITIAL_FILL[khu] ?? 0)) seats[i] = person(rng);
  return seats;
}

/** Một bước giả lập: một người vào chỗ trống hoặc một người rời đi. Không đụng chỗ được giữ. */
export function tick(seats: KhuSeats, rng: () => number, keep: number[] = [], cap = SEATS): KhuSeats {
  const next = seats.slice();
  const filled = next.map((s, i) => (s && !keep.includes(i) ? i : -1)).filter((i) => i >= 0);
  const empty = next.map((s, i) => (!s && !keep.includes(i) ? i : -1)).filter((i) => i >= 0);
  const count = next.filter(Boolean).length;
  const join = empty.length > 0 && count < cap && (filled.length === 0 || rng() < 0.5);
  if (join) next[empty[Math.floor(rng() * empty.length)]] = person(rng);
  else if (filled.length > 0) next[filled[Math.floor(rng() * filled.length)]] = null;
  return next;
}
