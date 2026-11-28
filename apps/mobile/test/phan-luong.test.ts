import { describe, expect, it } from 'vitest';
import { CELL_H, FREE_DIST, LANE_DX, OUTSIDE, Z_STEP, hallLayout, offSeat, stageFit } from '../src/lib/phat-duong/layout';
import { lanes } from '../src/lib/phat-duong/lanes';
import type { Pt } from '../src/lib/phat-duong/plan';
import { ARRIVE, RA, advance, blocked, dirAt, lengthOf, pointAt, track } from '../src/lib/phat-duong/traffic';
import { COLS, ROWS, SEATS } from '../src/lib/presence';

// Phân luồng Phật đường: làn giữa chỉ đi lên, hai làn bên chỉ đi xuống; vào chỗ đi làn sát lưng dãy, rời chỗ đi làn giữa hai dãy.
const FITS = [stageFit(390, 480).L, stageFit(375, 380).L, stageFit(430, 620).L, stageFit(820, 700).L, hallLayout(492, 600)];
const rowOf = (i: number) => Math.floor(i / COLS);
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** Các đoạn thẳng đứng trên một làn của lối giữa (x cố định) và hướng đi của nó. */
function verticals(L: ReturnType<typeof hallLayout>, pts: Pt[]) {
  const out: { lane: -1 | 0 | 1; dy: number }[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (!close(a.x, b.x) || close(a.y, b.y)) continue;
    for (const lane of [-1, 0, 1] as const) if (close(a.x, L.laneX(lane))) out.push({ lane, dy: b.y - a.y });
  }
  return out;
}
/** Chân người đi (lấy mẫu dọc đường) không bước lên bồ đoàn của ai (quanh chỗ đặt chân người ngồi), trừ chỗ được phép
 *  (chỗ đi / chỗ tới). Đi ngang phía trước người ngồi (giữa thảm lạy và dãy đầu) thì được: người ngồi che bớt chân người đi. */
function clearOfSeats(L: ReturnType<typeof hallLayout>, pts: Pt[], allow: number[], step = 1) {
  const t = track(pts);
  for (let s = 0; s <= lengthOf(t); s += step) {
    const p = pointAt(t, s);
    for (let i = 0; i < SEATS; i++) {
      if (allow.includes(i)) continue;
      const f = L.seatFoot(i);
      if (Math.abs(p.x - f.x) < L.cellW / 2 - 3 && p.y > f.y - 16 && p.y < f.y + 6) return `bước lên chỗ ${i} tại (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`;
    }
  }
  return null;
}

describe('phân luồng: đường đi', () => {
  it('ba làn trong lối giữa cách nhau 30, đều nằm trong lối giữa (không đè lên nệm)', () => {
    for (const L of FITS) {
      expect(L.laneX(1) - L.laneX(0)).toBe(LANE_DX);
      for (const s of [-1, 1] as const) {
        const edge = s < 0 ? L.cellX(COLS / 2 - 1) + L.cellW : L.cellX(COLS / 2);
        expect(Math.abs(L.laneX(s) - edge)).toBeGreaterThanOrEqual(10); // còn chỗ cho người đi sát khối nệm
      }
    }
  });

  it('hai làn sau lưng mỗi dãy nằm giữa hai dãy nệm: làn vào sát lưng, làn ra ở giữa, cách nhau >= 11', () => {
    for (const L of FITS)
      for (let r = 0; r < ROWS; r++) {
        expect(L.yIn(r)).toBeGreaterThan(L.rowY(r) + CELL_H);
        expect(L.yOut(r) - L.yIn(r)).toBeGreaterThanOrEqual(11);
        if (r < ROWS - 1) expect(L.yOut(r)).toBeLessThan(L.rowY(r + 1));
      }
  });

  it('làn giữa chỉ đi lên, hai làn bên chỉ đi xuống, ở mọi đường của người khác và của mình', () => {
    for (const L of FITS) {
      const N = lanes(L);
      const all: Pt[][] = [N.doorToQueue(), ...[-2, -1, 0, 1, 2].map((j) => N.doorToSpot(j))];
      for (let i = 0; i < SEATS; i++) {
        all.push(N.spotToSeat(L.sideOf(i), i), N.spotToSeat(0, i), N.seatToDoor(i), N.seatToQueue(i));
      }
      all.push(N.spotToDoor(0, 1), N.spotToDoor(-1, -1));
      for (const pts of all)
        for (const v of verticals(L, pts)) {
          if (v.lane === 0) expect(v.dy).toBeLessThan(0);
          else expect(v.dy).toBeGreaterThan(0);
        }
    }
  });

  it('vào chỗ: lạy ở chỗ lạy bên khối mình, xuống làn bên khối mình, đi làn sát lưng dãy rồi bước chéo lên nệm', () => {
    for (const L of FITS) {
      const N = lanes(L);
      for (let i = 0; i < SEATS; i++) {
        const s = L.sideOf(i);
        for (const j of [s, 2 * s]) expect(clearOfSeats(L, N.spotToSeat(j, i), [i]), `chỗ lạy ${j} -> ${i}`).toBeNull();
        const pts = N.spotToSeat(s, i);
        expect(pts[0]).toEqual(L.spot(s));
        expect(pts[pts.length - 1]).toEqual(L.seatFoot(i));
        expect(pts.some((p) => close(p.x, L.laneX(s)))).toBe(true);
        expect(pts.some((p) => close(p.x, L.laneX(-s as -1 | 1)))).toBe(false); // không sang làn khối bên kia
        const horiz = pts.filter((p, k) => k > 0 && close(p.y, pts[k - 1].y) && !close(p.x, pts[k - 1].x));
        for (const p of horiz.slice(1)) expect(p.y).toBeCloseTo(L.yIn(rowOf(i)));
        expect(clearOfSeats(L, pts, [i])).toBeNull();
      }
    }
  });

  it('rời chỗ: bước chéo xuống làn giữa hai dãy, ra làn bên khối mình, đi ra quá mép dưới sảnh; không đè lên nệm người khác', () => {
    for (const L of FITS) {
      const N = lanes(L);
      for (let i = 0; i < SEATS; i++) {
        const pts = N.seatToDoor(i);
        expect(pts[0]).toEqual(L.seatFoot(i));
        expect(pts[pts.length - 1].y).toBeCloseTo(L.roomH + OUTSIDE); // khuất hẳn cả đầu sau mép dưới
        expect(pts[pts.length - 1].x).toBeCloseTo(L.laneX(L.sideOf(i)));
        expect(pts[1].y).toBeCloseTo(L.yOut(rowOf(i)));
        for (let k = 1; k < pts.length; k++) expect(pts[k].y).toBeGreaterThanOrEqual(pts[k - 1].y - 1e-9); // chỉ đi xuống / đi ngang
        expect(clearOfSeats(L, pts, [i])).toBeNull();
      }
    }
  });

  it('vào từ ngoài cửa: bắt đầu dưới mép sảnh đủ xa để cả người (kể cả đầu) còn khuất', () => {
    for (const L of FITS) {
      const N = lanes(L);
      expect(N.doorToQueue()[0]).toEqual({ x: L.ax, y: L.roomH + OUTSIDE });
      expect(OUTSIDE).toBeGreaterThanOrEqual(Math.ceil(520 * 0.18 * 1.08)); // người cao nhất khi đi
    }
  });

  it('lớp vẽ: người giữa hai hàng nằm trên hàng trước, dưới hàng sau; cùng khoảng thì người thấp hơn vẽ đè lên', () => {
    for (const L of FITS) {
      for (let r = 0; r < ROWS; r++) {
        const y = L.yOut(r); // giữa hàng r và hàng r + 1
        expect(L.zAt(y)).toBeGreaterThan(L.seatZ(r));
        if (r < ROWS - 1) expect(L.zAt(y)).toBeLessThan(L.seatZ(r + 1));
        expect(L.zAt(y + 5)).toBeGreaterThan(L.zAt(y));
      }
      // ngoài cửa vẫn trên mọi hàng
      expect(L.zAt(L.roomH + OUTSIDE)).toBeGreaterThan(L.seatZ(ROWS - 1));
      expect(L.zAt(L.roomH + OUTSIDE)).toBeLessThan((2 * ROWS + 1) * Z_STEP);
    }
  });

  it('thảm lạy 5 chỗ: chỗ giữa ở tâm lối, hai bên đối xứng; chỗ chờ ở làn giữa dưới thảm', () => {
    for (const L of FITS) {
      expect(L.spot(0).x).toBeCloseTo(L.ax);
      expect(L.spot(-2).x + L.spot(2).x).toBeCloseTo(2 * L.ax);
      expect(L.queue.x).toBeCloseTo(L.ax);
      expect(L.queue.y).toBeGreaterThan(L.mat.y);
      expect(L.queue.y).toBeLessThan(L.yIn(0)); // chờ trong lối giữa, ngang dãy đầu (không chắn lối sau lưng dãy đầu)
    }
  });
});

describe('rời chỗ: nệm trống lại khi đã bước khỏi nệm vài bước', () => {
  it('nhả nệm sau khi chân ra khỏi mặt nệm (rộng 36) và trước khi tới làn bên, ở mọi chỗ ngồi', () => {
    expect(FREE_DIST).toBeGreaterThan(18 + 6); // quá mép nệm ít nhất một bước ngắn
    for (const L of FITS) {
      const N = lanes(L);
      for (let i = 0; i < SEATS; i++) {
        const foot = L.seatFoot(i);
        const pts = N.seatToDoor(i);
        const t = track(pts);
        // quãng đi tới lúc nhả nệm
        let s = 0;
        while (s <= lengthOf(t) && !offSeat(foot, pointAt(t, s))) s += 0.5;
        expect(s).toBeLessThan(lengthOf(t));
        // trước khi tới làn bên (điểm thứ 3 của đường ra: chỗ rẽ xuống làn bên)
        const toLane = lengthOf(track(pts.slice(0, 3)));
        expect(s).toBeLessThan(toLane);
        // chưa nhả khi còn đứng trên nệm
        expect(offSeat(foot, { x: foot.x + 17, y: foot.y })).toBe(false);
      }
    }
  });
});

describe('phân luồng: đi có nhường nhau', () => {
  const up = track([{ x: 0, y: 300 }, { x: 0, y: 0 }]);
  const right = track([{ x: 0, y: 100 }, { x: 300, y: 100 }]);
  it('đường đi: độ dài, điểm, hướng', () => {
    const t = track([{ x: 0, y: 0 }, { x: 30, y: 40 }, { x: 30, y: 100 }]);
    expect(lengthOf(t)).toBeCloseTo(110);
    expect(pointAt(t, 25)).toEqual({ x: 15, y: 20 });
    expect(pointAt(t, 80)).toEqual({ x: 30, y: 70 });
    expect(dirAt(t, 80)).toEqual({ x: 0, y: 1 });
  });
  it('không ai phía trước: đi đều tốc, dừng ở cuối đường', () => {
    expect(advance(up, 0, 0.05, 100, [])).toBeCloseTo(5);
    expect(advance(up, 298, 0.05, 100, [])).toBeCloseTo(300);
  });
  it('có người ngay phía trước cùng làn: không bước vào vùng giữ khoảng cách', () => {
    const other = { x: 0, y: 300 - RA - 2 };
    const s = advance(up, 0, 0.05, 100, [other]);
    const p = pointAt(up, s);
    expect(other.y - p.y).toBeLessThanOrEqual(0); // p.y >= other.y: không vượt lên
    expect(blocked({ x: 0, y: 300 }, p, { x: 0, y: -1 }, [other])).toBe(false);
    // đứng sát rồi thì chờ
    expect(advance(up, 2, 0.05, 100, [other])).toBe(2);
  });
  it('người phía sau không chặn; người ở làn bên cạnh (cách 30) đi song song không chặn', () => {
    expect(advance(up, 100, 0.05, 100, [{ x: 0, y: 230 }])).toBeCloseTo(105);
    expect(advance(up, 100, 0.05, 100, [{ x: 30, y: 190 }])).toBeCloseTo(105);
  });
  it('sát đích (còn dưới ARRIVE) thì tới luôn, kể cả có người phía trước: không kẹt mãi ngay trước đích', () => {
    expect(0.03).toBeLessThan(ARRIVE);
    expect(advance(up, 300 - 0.03, 0.05, 100, [])).toBe(300);
    expect(advance(up, 300 - 0.03, 0.05, 100, [{ x: 0, y: -5 }])).toBe(300);
    // bị chặn, chia đôi bước còn lại nhỏ hơn ARRIVE thì đứng chờ (không nhích từng chút)
    expect(advance(up, 290, 0.05, 100, [{ x: 0, y: -15 }])).toBe(290);
  });
  it('đi ngang: người ở làn kia của lối giữa hai dãy (lệch sâu 13) không chặn, cùng làn thì chặn', () => {
    expect(advance(right, 100, 0.05, 100, [{ x: 112, y: 113 }])).toBeCloseTo(105);
    expect(advance(right, 100, 0.05, 100, [{ x: 112, y: 100 }])).toBe(100);
  });
});
