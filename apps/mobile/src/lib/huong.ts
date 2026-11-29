/** Hương cháy trên bàn thờ. Chỉ là trạng thái theo thời gian, không lưu lại khi thoát app. */
export const BURN_MS = 3 * 60 * 1000;
/** Nến cháy 7 phút ở mọi bàn thờ có nến (hương 3 phút). */
export const NEN_MS = 7 * 60 * 1000;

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

/** Nến cháy hết còn lại mẩu này của thân (không tính phần đầu có tim). */
export const MAU_NEN = 0.2;

/** Phần thân nến còn lại: chưa thắp thì nguyên cây, đang cháy ngắn dần như hương, cháy hết còn mẩu nến (bấm thắp lại là cây mới). */
export function thanNenConLai(s: HuongState): number {
  if (s.phase === 'idle') return 1;
  if (s.phase === 'ash') return MAU_NEN;
  return MAU_NEN + (1 - MAU_NEN) * Math.min(1, Math.max(0, s.left));
}
