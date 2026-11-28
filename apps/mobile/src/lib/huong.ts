/** Hương cháy trên bàn thờ. Chỉ là trạng thái theo thời gian, không lưu lại khi thoát app. */
export const BURN_MS = 3 * 60 * 1000;
/** Nến (bàn thờ Công giáo) cháy lâu hơn hương. */
export const NEN_MS = 10 * 60 * 1000;

export type HuongPhase = 'idle' | 'burning' | 'ash';

export interface HuongState {
  phase: HuongPhase;
  /** Phần hương còn lại, 1 = nguyên, 0 = tàn */
  left: number;
}

/** litAt: lúc thắp (ms), null nếu chưa thắp. */
export function huongState(litAt: number | null, now: number, burnMs = BURN_MS): HuongState {
  if (litAt === null) return { phase: 'idle', left: 1 };
  const e = now - litAt;
  if (e <= 0) return { phase: 'burning', left: 1 };
  if (e >= burnMs) return { phase: 'ash', left: 0 };
  return { phase: 'burning', left: 1 - e / burnMs };
}

/** Ba nén cháy hơi lệch nhau ở giữa chừng cho tự nhiên, nhưng cùng nguyên lúc đầu và cùng tàn lúc cuối. */
const WOBBLE = [0, -0.06, 0.06];
export function stickLengths(left: number): number[] {
  const burned = Math.min(1, Math.max(0, 1 - left));
  return WOBBLE.map((w) => Math.min(1, Math.max(0, 1 - (burned + w * Math.sin(Math.PI * burned)))));
}
