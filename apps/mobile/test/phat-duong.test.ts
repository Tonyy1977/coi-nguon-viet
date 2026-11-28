import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CharAnims } from '../src/lib/phat-duong/anims';
import { AISLE, CELL_H, CELL_W, CELL_W_MAX, DECOR, HALL_W, LANE, LANE_MAX, MAT_OVAL, SEN_ROW, VIDEO, type Node, linTimeAt, profTimeAt, stageFit, videoScaleFor } from '../src/lib/phat-duong/layout';
import { type Leg, planLegs } from '../src/lib/phat-duong/plan';
import { COLS, ROWS, SEATS } from '../src/lib/presence';
import meta from './fixtures/anim-meta.json';

// Bộ hoạt ảnh của 6 nhân vật, chỉ có số khung và thông số (không nạp ảnh), đủ để lập đường đi.
type Fx = { label: string; speed: number; scale: number; anims: Record<string, { n: number } & Record<string, unknown>> };
const SETS = Object.fromEntries(
  Object.entries(meta as Record<string, Fx>).map(([k, v]) => [
    k,
    {
      label: v.label,
      speed: v.speed,
      scale: v.scale,
      looks: [],
      ...Object.fromEntries(Object.entries(v.anims).map(([n, a]) => [n, { ...a, frames: Array.from({ length: a.n }, (_, i) => i) }])),
    } as unknown as CharAnims,
  ]),
);
const NODES: Node[] = [...Array.from({ length: SEATS }, (_, i) => i), 'door', 'mat'];
// các máy thử: (tên, rộng, cao, vùng an toàn trên, dưới) tính bằng điểm. Sân khấu = phần dưới hai tab tới thanh nút dưới.
const DEVICES: [string, number, number, number, number][] = [
  ['iPhone Pro Max', 440, 956, 62, 34], ['iPhone 16 Pro', 402, 874, 62, 34], ['iPhone 16', 393, 852, 59, 34], ['iPhone mini', 375, 812, 50, 34],
  ['iPhone SE', 375, 667, 20, 0], ['Android 412x915', 412, 915, 48, 24], ['Android 384x854', 384, 854, 32, 48], ['Android 360x780', 360, 780, 36, 48],
  ['iPad', 820, 1180, 24, 20], ['Android 360x640', 360, 640, 24, 0],
];
const FITS = DEVICES.map(([name, w, h, top, bot]) => {
  const video = ((w - 32) * 9) / 16;
  const stage0 = h - top - bot - 52 - video - 60 - 75; // tiêu đề 52, hai tab 60, thanh nút dưới 75
  const vs = videoScaleFor(w, stage0, video);
  const stage = stage0 + (1 - vs) * video;
  return { name, w, h: stage, vs, ...stageFit(w, stage) };
});
const ROOMS = FITS.map((f) => f.L);
/** Người đứng cao nhất (Anh, cỡ 1.08) cao chừng này trên chỗ đặt chân, tính bằng điểm thiết kế. */
const STAND_TOP = 78 * 1.2 * 1.08;

/** Vị trí chân theo thời gian trong một chặng (giống hệt cách app cho người đi). */
function posAt(L: Leg, t: number) {
  if (L.kind === 'walk') {
    let p = L.pts[0], tt = t;
    for (const g of L.prof) {
      if (tt <= g.ms) {
        const u = tt / g.ms, a = g.vs, b = g.ve, f = (2 * a * u + (b - a) * u * u) / (a + b);
        return { x: p.x + (g.to.x - p.x) * f, y: p.y + (g.to.y - p.y) * f };
      }
      tt -= g.ms; p = g.to;
    }
    return L.pts[L.pts.length - 1];
  }
  const P = L.pts, lens = P.slice(1).map((q, i) => Math.hypot(q.x - P[i].x, q.y - P[i].y)), tot = lens.reduce((a, b) => a + b, 0);
  let s = tot > 0 ? (t / L.ms) * tot : 0;
  for (let i = 0; i < lens.length; i++) {
    if (s <= lens[i] || i === lens.length - 1) {
      const u = lens[i] > 0 ? Math.min(1, s / lens[i]) : 1;
      return { x: P[i].x + (P[i + 1].x - P[i].x) * u, y: P[i].y + (P[i + 1].y - P[i].y) * u };
    }
    s -= lens[i];
  }
  return P[P.length - 1];
}

describe('đường đi trong Phật đường 3D', () => {
  it('đi đúng từ chỗ đầu tới chỗ cuối, không ra ngoài sàn', () => {
    for (const L of ROOMS) {
      const W = L.W, H = L.roomH;
      const at = (n: Node) => (n === 'door' ? L.door : n === 'mat' ? L.mat : L.seatFoot(n));
      for (const a of NODES)
        for (const b of NODES) {
          if (a === b) continue;
          const p = L.pathBetween(a, b);
          expect(p[0]).toEqual(at(a));
          expect(p[p.length - 1]).toEqual(at(b));
          for (const q of p) {
            expect(q.x).toBeGreaterThanOrEqual(0);
            expect(q.x).toBeLessThanOrEqual(W);
            expect(q.y).toBeGreaterThanOrEqual(0);
            expect(q.y).toBeLessThanOrEqual(H);
          }
        }
    }
  });

  it('không bao giờ len qua giữa hai người đang ngồi', () => {
    for (const L of ROOMS) {
      const rowOf = (i: number) => Math.floor(i / COLS);
      // điểm nào nằm trong dải một hàng ghế thì phải ở trong ô của chính chỗ đi / chỗ đến, ở lối giữa hoặc ngoài khối ghế
      const band = (y: number) => {
        for (let r = 0; r < ROWS; r++) if (y > L.rowY(r) + 6 && y < L.rowY(r) + CELL_H - 2) return r;
        return -1;
      };
      const own = (p: { x: number; y: number }, n: Node) => typeof n === 'number' && p.x >= L.cellX(n) && p.x <= L.cellX(n) + L.cellW && rowOf(n) === band(p.y);
      const free = (x: number) => Math.abs(x - L.ax) < AISLE / 2 || x < L.gx || x > L.gx + COLS * L.cellW + AISLE;
      let bad = 0;
      for (const a of NODES)
        for (const b of NODES) {
          if (a === b) continue;
          const p = L.pathBetween(a, b);
          for (let s = 1; s < p.length; s++)
            for (let k = 0; k <= 60; k++) {
              const q = { x: p[s - 1].x + ((p[s].x - p[s - 1].x) * k) / 60, y: p[s - 1].y + ((p[s].y - p[s - 1].y) * k) / 60 };
              if (band(q.y) >= 0 && !own(q, a) && !own(q, b) && !free(q.x)) bad++;
            }
        }
      expect(bad).toBe(0);
    }
  });

  it('bộ dò có bắt được đường thẳng chéo qua người (kiểm tra chính bài test)', () => {
    const L = ROOMS[0];
    const a = L.seatFoot(SEATS - 2), b = L.seatFoot(1);
    const band = (y: number) => [...Array(ROWS).keys()].some((r) => y > L.rowY(r) + 6 && y < L.rowY(r) + CELL_H - 2);
    let hit = false;
    for (let k = 0; k <= 60; k++) {
      const q = { x: a.x + ((b.x - a.x) * k) / 60, y: a.y + ((b.y - a.y) * k) / 60 };
      if (band(q.y) && Math.abs(q.x - L.ax) >= AISLE / 2) hit = true;
    }
    expect(hit).toBe(true);
  });

  it('người đi được vẽ đúng lớp: đổi lớp đúng lúc chân chạm mép bồ đoàn, tới chỗ thì đứng trên bồ đoàn', () => {
    for (const L of [ROOMS[0], ROOMS[4], ROOMS[5]]) {
      for (const set of Object.values(SETS)) {
        let events = 0;
        for (const a of NODES)
          for (const b of NODES) {
            if (a === b || (a === 'door' && b === 'mat') || (a === 'mat' && b === 'door')) continue;
            const legs = planLegs(L.pathBetween(a, b), typeof a === 'number' || a === 'door' ? 'up' : 'down', typeof b === 'number' ? 'up' : null, set);
            for (const leg of legs) {
              let z = L.zFor(leg.pts[0].y);
              for (const e of L.zSteps(leg.pts, leg.kind === 'walk' ? profTimeAt(leg.pts[0], leg.prof) : linTimeAt(leg.pts, leg.ms))) {
                events++;
                const p = posAt(leg, e.t);
                expect([...Array(ROWS).keys()].some((r) => Math.abs(p.y - (L.footLine(r) - 0.5)) < 0.8)).toBe(true);
                z = e.z;
              }
              expect(z).toBe(L.zFor(leg.pts[leg.pts.length - 1].y));
            }
            if (typeof b === 'number') expect(L.zFor(L.seatFoot(b).y)).toBe(2 * Math.floor(b / COLS) + 2);
          }
        expect(events).toBeGreaterThan(100);
      }
    }
  });

  it('vừa mọi cỡ màn: không méo, khối ghế gọn và cân hai bên, cửa ở mép dưới', () => {
    for (const f of FITS) {
      const L = f.L;
      expect(L.W * f.k).toBeCloseTo(f.w, 6);
      expect(L.roomH * f.k).toBeCloseTo(f.h, 6);
      expect(L.cellW).toBeGreaterThanOrEqual(CELL_W - 1e-9);
      expect(L.cellW).toBeLessThanOrEqual(CELL_W_MAX + 1e-9);
      expect(L.lane).toBeGreaterThanOrEqual(LANE - 1e-9);
      expect(L.lane).toBeLessThanOrEqual(LANE_MAX + 1e-9);
      const left = L.cellX(0), right = L.W - (L.cellX(COLS - 1) + L.cellW);
      expect(left, f.name).toBeGreaterThan(0);
      expect(right).toBeCloseTo(left, 6);
      expect(L.door.y).toBe(L.roomH - 4);
      expect(L.mat.x).toBeCloseTo(L.W / 2, 6);
    }
  });

  it('ảnh trang trí: chân bậc thềm ngay trên nệm lạy, hàng nút Sen nằm trên đèn lồng, không lộ mép trên, sàn gỗ bắt đầu dưới phần đục', () => {
    for (const { name, k, L, decor, floorTop } of FITS) {
      const stepY = decor.top + DECOR.step * decor.h;
      expect((L.oy + MAT_OVAL) * k - stepY, name).toBeCloseTo(2, 6);
      expect(decor.top + DECOR.lantern * decor.h, name).toBeGreaterThanOrEqual(SEN_ROW.top + SEN_ROW.h + SEN_ROW.gap - 1e-6);
      expect(decor.top, name).toBeGreaterThanOrEqual(-DECOR.crop * decor.h - 1e-6); // phần khuất chỉ là chỗ đã mờ gần hết
      expect(floorTop, name).toBeGreaterThanOrEqual(decor.top + 0.32 * decor.h); // ảnh đục hẳn từ 32%
      expect(floorTop, name).toBeLessThanOrEqual(decor.top + 0.66 * decor.h); // tới 66% mới bắt đầu mờ vào sàn
      expect(decor.w).toBeCloseTo(L.W * k, 6);
    }
  });

  it('người đứng lạy (người cao nhất) hiện trọn, đầu vẫn dưới hàng nút Sen', () => {
    for (const { name, k, L } of FITS) expect((L.mat.y - STAND_TOP) * k, name).toBeGreaterThanOrEqual(SEN_ROW.top + SEN_ROW.h);
  });

  it('trên các điện thoại thường, hai bên sàn chỉ còn trống ít (dưới 32 điểm màn hình)', () => {
    for (const f of FITS.filter((x) => !['iPhone SE', 'iPad', 'Android 360x640'].includes(x.name))) {
      const sideGap = (f.L.cellX(0) + f.L.cellW / 2 - 18) * f.k; // tới mép bồ đoàn ngoài cùng
      expect(sideGap, f.name).toBeLessThan(32);
    }
  });

  it('máy màn thấp: khung phát thu lại vừa đủ (không dưới 70%) để sảnh đủ lớn; máy thường giữ nguyên khung phát', () => {
    for (const f of FITS) {
      expect(f.vs).toBeGreaterThanOrEqual(VIDEO.minScale);
      expect(f.vs).toBeLessThanOrEqual(1);
      // chưa chạm mức thu nhỏ tối đa thì sảnh phải đạt cỡ kGood (máy cực thấp thì khung phát dừng ở 70%)
      if (f.vs > VIDEO.minScale) expect(f.k, f.name).toBeGreaterThanOrEqual(Math.min(VIDEO.kGood, f.w / HALL_W) - 1e-6);
    }
    const by = (n: string) => FITS.find((x) => x.name === n)!;
    expect(by('iPhone SE').vs).toBeLessThan(1);
    for (const n of ['iPhone Pro Max', 'iPhone 16 Pro', 'iPhone 16', 'Android 412x915', 'Android 384x854']) expect(by(n).vs, n).toBe(1);
  });

  it('sảnh chuẩn 8 x 4 rộng hơn cao; cỡ người không vượt mức cho phép', () => {
    expect(HALL_W).toBe(8 * CELL_W + AISLE + 24);
    for (const f of FITS) expect(f.k).toBeLessThanOrEqual(1.3);
  });
});

describe('người ngồi quanh: khung đi (trọn đường), lạy, xoay lưng ngồi theo màu áo', () => {
  const src = readFileSync(join(__dirname, '../src/lib/phat-duong/crowd.ts'), 'utf8');
  const files = new Set(readdirSync(join(__dirname, '../assets/crowd')));
  for (const [k, v] of Object.entries(meta as Record<string, Fx>)) {
    const t = v.anims.turnSit as { n: number; faceFrom?: number; sitFrom: number };
    const w = v.anims.walkRight as { n: number };
    const n = (name: string) => (v.anims[name] as { n: number }).n;
    it(`${k}: 3 màu áo, mỗi màu đủ khung đi 3 hướng, lạy, bái tại chỗ, quay mặt ra -> nghiêng -> ngồi, có file thật`, () => {
      const prof = Number(new RegExp(`${k}: \\{ profile: (\\d+)`).exec(src)?.[1]);
      expect(prof).toBeGreaterThanOrEqual(t.faceFrom ?? 0);
      expect(prof).toBeLessThan(t.sitFrom);
      for (const l of [1, 2, 3]) {
        const kinds: [string, number][] = [
          ['walk', w.n],
          ['sit', t.n - 1 - prof],
          ['up', n('walkUp')],
          ['down', n('walkDown')],
          ['bow', n('bow')],
          ['front', prof - (t.faceFrom ?? 0)],
          ['bai', n('bai')],
        ];
        for (const [kind, cnt] of kinds) {
          const re = new RegExp(`assets/crowd/(${k}_l${l}_${kind}_\\d+\\.webp)`, 'g');
          const names = [...src.matchAll(re)].map((m) => m[1]);
          expect(names.length, `${k} l${l} ${kind}`).toBe(cnt);
          for (const f of names) expect(files.has(f)).toBe(true);
        }
      }
    });
  }
});

describe('bái tại chỗ (clip bái): chắp tay, cúi, buông tay', () => {
  for (const [k, v] of Object.entries(meta as Record<string, Fx>)) {
    const b = v.anims.bai as { n: number; bowFrom: number; bowPeak: number } | undefined;
    it(`${k}: có clip bái, đoạn cúi nằm giữa lúc chắp tay xong và lúc buông tay`, () => {
      expect(b).toBeDefined();
      if (!b) return;
      expect(b.bowFrom).toBeGreaterThan(0); // có đoạn chắp tay trước khi cúi
      expect(b.bowPeak).toBeGreaterThan(b.bowFrom + 5); // cúi xuống đủ lâu
      expect(b.n - 1 - b.bowPeak).toBeGreaterThan(10); // còn đứng lên và buông tay sau khi cúi
    });
  }
});
