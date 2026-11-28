import type { AnimName, CharAnims, TurnAnim } from './anims';

export type Pt = { x: number; y: number };
export type Dir = 'up' | 'down' | 'left' | 'right';
export const IN_PLACE_MS = 70; // ms mỗi khung khi xoay tại chỗ (đứng dậy rồi quay ra lối, tới ghế rồi quay vào)
export const MIN_ARC = 0.5; // chỗ hẹp: đường cong thu nhỏ tối đa còn 50% (đi chậm lại); hẹp hơn nữa thì xoay tại chỗ
export const RAMP_MS = 300; // đi chậm dần trước chỗ rẽ / nhanh dần sau chỗ rẽ trong khoảng này, để tốc độ không đổi đột ngột
export const STOP_V = 0.5; // tốc độ lúc bắt đầu đi và lúc sắp dừng (so với tốc độ đi đều)

export const WALK: Record<Dir, AnimName> = { up: 'walkUp', down: 'walkDown', left: 'walkLeft', right: 'walkRight' };
// Mỗi hướng rẽ: ưu tiên clip quay đúng chiều tự nhiên, không có thì phát ngược clip chiều kia
export const TURNS: Record<string, [AnimName, boolean][]> = {
  'up>right': [['turnUR', false], ['turnRU', true]], 'right>up': [['turnRU', false], ['turnUR', true]],
  'up>left': [['turnUL', false], ['turnLU', true]], 'left>up': [['turnLU', false], ['turnUL', true]],
  'down>right': [['turnDR', false], ['turnRD', true]], 'right>down': [['turnRD', false], ['turnDR', true]],
  'down>left': [['turnDL', false], ['turnLD', true]], 'left>down': [['turnLD', false], ['turnDL', true]],
};
export const hasTurns = (set: CharAnims) => Object.values(TURNS).some((l) => l.some(([n]) => !!set[n]));
const VEC: Record<Dir, Pt> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
export const dirOf = (a: Pt, b: Pt): Dir => { const dx = b.x - a.x, dy = b.y - a.y; return Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'up' : 'down') : dx > 0 ? 'right' : 'left'; };
export const opposite = (a: Dir, b: Dir) => (a === 'up' && b === 'down') || (a === 'down' && b === 'up') || (a === 'left' && b === 'right') || (a === 'right' && b === 'left');

/** Một quãng chuyển động: tới điểm `to` trong `ms`, tốc độ đổi đều từ `vs` tới `ve` (1 = tốc độ đi đều). */
export type Seg = { to: Pt; ms: number; vs: number; ve: number };
export type Leg =
  | { kind: 'walk'; dir: Dir; pts: Pt[]; ms: number; start?: number; prof: Seg[] }
  | { kind: 'turn'; name: AnimName; rev: boolean; pts: Pt[]; ms: number; frameMs: number };

/** Đường cong của một đoạn rẽ: mỗi khung đi một bước theo đúng hướng người đang quay mặt ở khung đó (theta),
 *  và bước dài ngắn theo nhịp chân trong clip (pace: lúc xoay bước ngắn lại), nên người không bị trôi. */
function curve(anim: TurnAnim, rev: boolean, from: Dir, to: Dir, speed: number) {
  const n = anim.frames.length, u = VEC[from], w = VEC[to], step = speed * anim.dur;
  const rel: Pt[] = [{ x: 0, y: 0 }];
  let x = 0, y = 0;
  for (let j = 0; j < n; j++) {
    const f = rev ? n - 1 - j : j; // khung đang hiện
    const th = rev ? 1 - anim.theta[f] : anim.theta[f];
    const a = (th * Math.PI) / 2;
    const st = step * (anim.pace?.[f] ?? 1);
    x += (u.x * Math.cos(a) + w.x * Math.sin(a)) * st;
    y += (u.y * Math.cos(a) + w.y * Math.sin(a)) * st;
    rel.push({ x, y });
  }
  return { rel, along: x * u.x + y * u.y, across: x * w.x + y * w.y };
}

/** Chia đường thành các chặng: đi thẳng (vòng bước) và rẽ.
 *  - Rẽ ở góc lối đi: đi theo đường cong bám góc xoay của người; chỗ hẹp thì thu nhỏ đường cong (đi chậm lại), quá hẹp thì xoay tại chỗ.
 *  - `face`: hướng đang quay mặt lúc bắt đầu; khác hướng đi đầu tiên thì xoay tại chỗ trước khi đi.
 *  - `endFace`: hướng cần quay mặt lúc tới nơi (vd. vào ghế thì quay lên bàn thờ); xoay tại chỗ ở cuối. */
export function planLegs(pts: Pt[], face: Dir | null, endFace: Dir | null, set: CharAnims): Leg[] {
  const spd = set.speed * (set.scale ?? 1); // người to thì bước dài hơn: tốc độ theo chiều cao
  const segs = pts.slice(1).map((p, i) => ({ dir: dirOf(pts[i], p), len: Math.hypot(p.x - pts[i].x, p.y - pts[i].y) }));
  if (!segs.length) return [];
  const cum = [0];
  segs.forEach((s) => cum.push(cum[cum.length - 1] + s.len));
  const total = cum[cum.length - 1];
  const at = (s: number): Pt => {
    let k = 0;
    while (k < segs.length - 1 && cum[k + 1] < s) k++;
    const t = segs[k].len > 0 ? Math.min(1, Math.max(0, (s - cum[k]) / segs[k].len)) : 0;
    return { x: pts[k].x + (pts[k + 1].x - pts[k].x) * t, y: pts[k].y + (pts[k + 1].y - pts[k].y) * t };
  };
  const between = (s0: number, s1: number): Pt[] => {
    const out = [at(s0)];
    for (let k = 1; k < pts.length - 1; k++) if (cum[k] > s0 + 1e-6 && cum[k] < s1 - 1e-6) out.push(pts[k]);
    out.push(at(s1));
    return out;
  };
  const dirAt = (s: number): Dir => { let k = 0; while (k < segs.length - 1 && cum[k + 1] <= s) k++; return segs[k].dir; };

  type Ev = { k: number; s: number; c: Pt; from: Dir; to: Dir; name: AnimName; rev: boolean; anim: TurnAnim; inPlace: boolean; rel: Pt[]; along: number; across: number; sc: number };
  const evs: Ev[] = [];
  const add = (k: number, from: Dir, to: Dir, inPlace: boolean) => {
    const t = (TURNS[`${from}>${to}`] ?? []).find(([n]) => !!set[n]);
    const anim = t ? (set[t[0]] as TurnAnim) : undefined;
    if (!t || !anim) return;
    evs.push({ k, s: cum[k], c: pts[k], from, to, name: t[0], rev: t[1], anim, inPlace, sc: 1, ...curve(anim, t[1], from, to, spd) });
  };
  if (face && face !== segs[0].dir && !opposite(face, segs[0].dir)) add(0, face, segs[0].dir, true);
  for (let k = 1; k < segs.length; k++) if (segs[k - 1].dir !== segs[k].dir) add(k, segs[k - 1].dir, segs[k].dir, false);
  const lastDir = segs[segs.length - 1].dir;
  if (endFace && endFace !== lastDir && !opposite(endFace, lastDir)) add(pts.length - 1, lastDir, endFace, true);

  // Chia chỗ: đường cong phải nằm gọn trên hai đoạn thẳng kề góc; đoạn nào hai góc cùng cần thì chia theo tỉ lệ.
  // Hai lượt: đường cong nào phải thu nhỏ quá MIN_ARC thì đổi sang xoay tại chỗ, nhường chỗ cho góc bên cạnh.
  for (let pass = 0; pass < 2; pass++) {
    const room = evs.map((e, i) => {
      if (e.inPlace) return [0, 0];
      const p = evs[i - 1], n = evs[i + 1];
      const pNeed = p && p.k === e.k - 1 && !p.inPlace ? p.across : 0;
      const nNeed = n && n.k === e.k + 1 && !n.inPlace ? n.along : 0;
      const segB = segs[e.k - 1].len, segA = segs[e.k].len;
      return [e.along + pNeed > segB ? (segB * e.along) / (e.along + pNeed) : e.along, e.across + nNeed > segA ? (segA * e.across) / (e.across + nNeed) : e.across];
    });
    evs.forEach((e, i) => {
      if (e.inPlace) return;
      e.sc = Math.min(1, room[i][0] / e.along, room[i][1] / e.across);
      if (e.sc < MIN_ARC) e.inPlace = true;
    });
  }

  const legs: Leg[] = [];
  let s = 0;
  let start: number | undefined;
  let v0 = STOP_V; // tốc độ lúc vào chặng đi kế tiếp (đầu đường: từ đứng yên)
  // tốc độ tương đối ở khung đầu / khung cuối của đường cong rẽ
  const edgeV = (arc: Pt[], ms: number, first: boolean) => {
    const a = first ? arc[0] : arc[arc.length - 2], b = first ? arc[1] : arc[arc.length - 1];
    return Math.min(1, Math.max(0.3, Math.hypot(b.x - a.x, b.y - a.y) / (spd * ms)));
  };
  const walkTo = (s1: number, v1: number) => {
    if (s1 - s > 0.5) {
      const len = s1 - s;
      // chậm dần / nhanh dần đều: quãng tăng tốc và giảm tốc, đường ngắn thì thu cả hai lại
      let d0 = ((v0 + 1) / 2) * spd * RAMP_MS, d1 = ((v1 + 1) / 2) * spd * RAMP_MS;
      if (d0 + d1 > len) { const k = len / (d0 + d1); d0 *= k; d1 *= k; }
      const vAt = (x: number) => x < d0 ? Math.sqrt(v0 * v0 + (1 - v0 * v0) * (x / d0)) : x > len - d1 ? Math.sqrt(v1 * v1 + (1 - v1 * v1) * ((len - x) / d1)) : 1;
      const cuts = [d0, len - d1];
      for (let k = 1; k < pts.length - 1; k++) if (cum[k] > s + 1e-6 && cum[k] < s1 - 1e-6) cuts.push(cum[k] - s);
      const inner = cuts.filter((x) => x > 1e-3 && x < len - 1e-3).sort((a, b) => a - b);
      const xs = [0, ...inner, len].filter((x, i, arr) => i === 0 || i === arr.length - 1 || x - arr[i - 1] > 1e-3);
      const prof: Seg[] = [];
      for (let i = 1; i < xs.length; i++) {
        const a = xs[i - 1], b = xs[i];
        const vs = vAt(a), ve = vAt(b);
        prof.push({ to: i === xs.length - 1 ? at(s1) : at(s + b), ms: Math.max(0.001, (2 * (b - a)) / ((vs + ve) * spd)), vs, ve });
      }
      legs.push({ kind: 'walk', dir: dirAt((s + s1) / 2), pts: between(s, s1), ms: prof.reduce((t, g) => t + g.ms, 0), start, prof });
      start = undefined; s = s1;
    }
  };
  // phần lẻ dưới 0.5 px không thành một chặng riêng: nối vào đầu chặng rẽ để đường đi không đứt
  const lead = (p: Pt): Pt[] => { const q = at(s); return Math.hypot(q.x - p.x, q.y - p.y) > 0.01 ? [q] : []; };
  for (const e of evs) {
    const n = e.anim.frames.length;
    if (e.inPlace) {
      walkTo(e.s, STOP_V);
      legs.push({ kind: 'turn', name: e.name, rev: e.rev, pts: [...lead(e.c), e.c, e.c], ms: n * IN_PLACE_MS, frameMs: IN_PLACE_MS });
      s = e.s;
      v0 = STOP_V;
    } else {
      const u = VEC[e.from];
      const a0 = e.along * e.sc;
      const A = { x: e.c.x - u.x * a0, y: e.c.y - u.y * a0 };
      const arc = e.rel.map((p) => ({ x: A.x + p.x * e.sc, y: A.y + p.y * e.sc }));
      walkTo(e.s - a0, edgeV(arc, e.anim.dur, true));
      legs.push({ kind: 'turn', name: e.name, rev: e.rev, pts: [...lead(A), ...arc], ms: n * e.anim.dur, frameMs: e.anim.dur });
      s = e.s + e.across * e.sc;
      v0 = edgeV(arc, e.anim.dur, false);
    }
    start = e.rev ? e.anim.exitRev : e.anim.exitFwd; // vòng bước sau đó nối đúng nhịp chân
  }
  walkTo(total, STOP_V);
  const end = pts[pts.length - 1], lastLeg = legs[legs.length - 1];
  if (lastLeg) {
    const q = lastLeg.pts[lastLeg.pts.length - 1];
    if (Math.hypot(q.x - end.x, q.y - end.y) > 0.01) {
      lastLeg.pts.push(end);
      if (lastLeg.kind === 'walk') lastLeg.prof.push({ to: end, ms: 1, vs: STOP_V, ve: STOP_V });
    }
  }
  return legs;
}
