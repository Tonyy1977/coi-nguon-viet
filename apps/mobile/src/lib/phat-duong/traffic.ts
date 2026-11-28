import type { Pt } from './plan';

/**
 * Đi lại có nhường nhau (người khác đi trọn đường trong Phật đường). Mỗi người đi đều tốc theo đường của mình;
 * mỗi nhịp chỉ bước tới nếu chỗ mới không quá gần người nào đang ở phía trước (theo hướng đang đi). Đường đi đã chia
 * làn (lanes.ts) nên không có hai người đi ngược chiều trên cùng một làn; còn lại là đi sau người khác (giữ khoảng cách,
 * người sau chậm lại / đứng chờ) và nhập làn (chờ người đang đi qua).
 */
/**
 * Vùng giữ khoảng cách quanh chỗ chân người phía trước (hình elip theo hướng đi, điểm thiết kế): dọc hướng đi 30;
 * bề ngang 24 khi đi lên / xuống (bề ngang một người: hai làn trong lối giữa cách nhau 30 nên đi song song không vướng),
 * 12 khi đi ngang (lệch nhau theo chiều sâu: hai làn giữa hai dãy nệm cách nhau 13, người trước người sau vẫn đi qua nhau được).
 */
export const RA = 30;
export const RB_SIDE = 24;
export const RB_DEPTH = 12;

export type Track = { pts: Pt[]; cum: number[] };

export function track(pts: Pt[]): Track {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, cum };
}
export const lengthOf = (t: Track) => t.cum[t.cum.length - 1];
/** Đoạn chứa quãng s. */
const segAt = (t: Track, s: number) => {
  let k = 0;
  while (k < t.pts.length - 2 && t.cum[k + 1] < s) k++;
  return k;
};
export function pointAt(t: Track, s: number): Pt {
  if (t.pts.length < 2) return t.pts[0];
  const k = segAt(t, s), len = t.cum[k + 1] - t.cum[k];
  const u = len > 1e-9 ? Math.min(1, Math.max(0, (s - t.cum[k]) / len)) : 1;
  return { x: t.pts[k].x + (t.pts[k + 1].x - t.pts[k].x) * u, y: t.pts[k].y + (t.pts[k + 1].y - t.pts[k].y) * u };
}
/** Hướng đi (vectơ đơn vị) ở quãng s. */
export function dirAt(t: Track, s: number): Pt {
  if (t.pts.length < 2) return { x: 0, y: -1 };
  const k = segAt(t, s), a = t.pts[k], b = t.pts[k + 1], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}

/** Chỗ mới `p1` có quá gần người nào đang ở phía trước (theo hướng đi `u` từ chỗ cũ `p0`) không. */
export function blocked(p0: Pt, p1: Pt, u: Pt, others: Pt[]): boolean {
  const rb = Math.hypot(RB_SIDE * u.y, RB_DEPTH * u.x);
  for (const q of others) {
    if ((q.x - p0.x) * u.x + (q.y - p0.y) * u.y <= 0) continue; // ở phía sau hoặc ngang: không chặn
    const dx = q.x - p1.x, dy = q.y - p1.y;
    const a = (dx * u.x + dy * u.y) / RA, b = (dx * u.y - dy * u.x) / rb; // dọc / ngang hướng đi
    if (a * a + b * b < 1) return true;
  }
  return false;
}

/** Còn cách cuối đường dưới mức này là coi như tới nơi. */
export const ARRIVE = 0.05;

/** Bước tới trong dt (ms) với tốc độ v (điểm/ms): chạm người phía trước thì bước ngắn lại (chia đôi), vẫn chạm thì đứng chờ.
 *  Đoạn cuối còn ngắn hơn ARRIVE thì bước hết luôn (không kẹt lại ngay trước đích). */
export function advance(t: Track, s: number, v: number, dt: number, others: Pt[]): number {
  const rest = lengthOf(t) - s;
  if (rest <= 0) return s;
  if (rest < ARRIVE) return s + rest;
  let ds = Math.min(v * dt, rest);
  const p0 = pointAt(t, s), u = dirAt(t, s);
  for (let k = 0; k < 5; k++) {
    if (!blocked(p0, pointAt(t, s + ds), u, others)) return s + ds;
    ds /= 2;
    if (ds < ARRIVE) break;
  }
  return s;
}
