import type { CharKey } from './phat-duong/anims';
import { nhanXungHo } from './hoSo';
import { SEATS_PER_SEN } from './mock';

/**
 * Giả lập người ra vào hội trường. Bản thật sẽ dùng Supabase Realtime Presence.
 * Quy tắc khi hai người chọn cùng một chỗ: ai gửi lên máy chủ trước thì được chỗ.
 */
/** Nhân vật trong Phật đường: thanh niên Anh / Chị, trung niên Chú / Cô, già Ông / Bà (cùng khóa với bộ hoạt ảnh). */
export type NhanVat = CharKey;
export const NHAN_VAT: NhanVat[] = ['anh', 'chi', 'chu', 'co', 'ong', 'ba'];
/** Số màu áo khi ngồi của mỗi nhân vật: 0 = áo gốc, 1..3 = các màu tông lam / đà. */
export const LOOKS = 4;

export interface Occupant {
  nv: NhanVat;
  /** màu áo khi ngồi (0 = áo gốc) */
  look: number;
  ten: string;
}

export type SenSeats = (Occupant | null)[];

export const ROWS = 4;
export const COLS = 8; // 4 chỗ, lối đi giữa (chỉ vẽ), 4 chỗ
export const SEATS = ROWS * COLS;

// Tên mẫu. Tên có xưng hô (Bà Sáu, Ông Tám...) chỉ gán cho đúng nhân vật; pháp danh "Diệu", "Tịnh" chỉ gán cho nữ.
// Chuỗi rỗng = người chưa đặt tên: hiện theo xưng hô của nhân vật, không gắn nhãn "Phật tử" (như người dùng thật, hoSo.ts).
const TEN_CHUNG = ['Minh Tâm', 'Thiện Nhân', '', 'Huệ An', '', 'Phước Thiện', 'Từ Tâm'];
const TEN_NU = ['Diệu Hạnh', 'Tịnh Liên', 'Diệu Âm'];
const TEN_RIENG: Record<NhanVat, string[]> = {
  anh: ['Anh Hai'],
  chi: ['Chị Lan'],
  chu: ['Chú Ba'],
  co: ['Cô Út'],
  ong: ['Ông Tám'],
  ba: ['Bà Sáu', 'Bà Năm'],
};
const NU: NhanVat[] = ['chi', 'co', 'ba'];

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Một người ngẫu nhiên (nhân vật, màu áo, tên) cho giả lập. */
export function randomPerson(rng: () => number): Occupant {
  return person(rng);
}

function person(rng: () => number): Occupant {
  const nv = NHAN_VAT[Math.floor(rng() * NHAN_VAT.length)];
  const pool = [...TEN_CHUNG, ...(NU.includes(nv) ? TEN_NU : []), ...TEN_RIENG[nv]];
  return { nv, look: Math.floor(rng() * LOOKS), ten: pool[Math.floor(rng() * pool.length)] || nhanXungHo(nv) };
}

/** Số người ban đầu của từng Sen (mẫu): Sen 1 đầy, Sen 2 gần nửa, Sen 3 trống. */
export const INITIAL_FILL = [SEATS_PER_SEN, 18, 0];

export function initialSen(sen: number, rng: () => number): SenSeats {
  const seats: SenSeats = Array.from({ length: SEATS }, () => null);
  const idx = Array.from({ length: SEATS }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  for (const i of idx.slice(0, INITIAL_FILL[sen] ?? 0)) seats[i] = person(rng);
  return seats;
}

/** Một bước giả lập: một người vào chỗ trống hoặc một người rời đi. Không đụng chỗ được giữ. */
export function tick(seats: SenSeats, rng: () => number, keep: number[] = [], cap = SEATS): SenSeats {
  const next = seats.slice();
  const filled = next.map((s, i) => (s && !keep.includes(i) ? i : -1)).filter((i) => i >= 0);
  const empty = next.map((s, i) => (!s && !keep.includes(i) ? i : -1)).filter((i) => i >= 0);
  const count = next.filter(Boolean).length;
  const join = empty.length > 0 && count < cap && (filled.length === 0 || rng() < 0.5);
  if (join) next[empty[Math.floor(rng() * empty.length)]] = person(rng);
  else if (filled.length > 0) next[filled[Math.floor(rng() * filled.length)]] = null;
  return next;
}

export type CrowdChange = { idx: number; occ: Occupant; dir: 'in' | 'out' };

/** Ai vừa vào (chỗ trống -> có người) và ai vừa ra (có người -> trống) giữa hai lần cập nhật một Sen,
 *  để vẽ người đó xoay lưng ngồi xuống hoặc đứng dậy rời đi. Bỏ qua người trong `skip` (chính mình: mình có người đi riêng). */
export function crowdDiff(prev: SenSeats, next: SenSeats, skip: Occupant[] = []): CrowdChange[] {
  const out: CrowdChange[] = [];
  next.forEach((occ, i) => {
    const was = prev[i];
    if (was === occ) return;
    if (!was && occ && !skip.includes(occ)) out.push({ idx: i, occ, dir: 'in' });
    else if (was && !occ && !skip.includes(was)) out.push({ idx: i, occ: was, dir: 'out' });
  });
  return out;
}

/** Chỗ còn chọn được: không có người ngồi và không có ai đang giữ (đang đi vào, hay vừa đứng dậy rời đi mà chưa bước khỏi nệm). */
export function seatFree(seats: SenSeats, idx: number, held: readonly number[] = []): boolean {
  return idx >= 0 && idx < SEATS && !seats[idx] && !held.includes(idx);
}

/** Chỗ trống gần nhất cạnh một chỗ, cùng hàng ưu tiên; bỏ qua chỗ đang có người giữ (`held`). Trả về -1 nếu không còn chỗ trong Sen. */
export function seatNear(seats: SenSeats, idx: number, held: readonly number[] = []): number {
  const row = Math.floor(idx / COLS);
  const col = idx % COLS;
  const free = (i: number) => seatFree(seats, i, held);
  for (const d of [1, -1]) {
    const c = col + d;
    if (c >= 0 && c < COLS && free(row * COLS + c)) return row * COLS + c;
  }
  let best = -1;
  let bestDist = Infinity;
  seats.forEach((_, i) => {
    if (!free(i)) return;
    const dist = Math.abs(Math.floor(i / COLS) - row) * 10 + Math.abs((i % COLS) - col);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  });
  return best;
}

