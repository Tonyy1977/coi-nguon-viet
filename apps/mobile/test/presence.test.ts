import { describe, expect, it } from 'vitest';
import { COLS, INITIAL_FILL, LOOKS, NHAN_VAT, SEATS, type Occupant, crowdDiff, initialSen, mulberry32, randomPerson, seatFree, seatNear, tick } from '../src/lib/presence';

const count = (s: unknown[]) => s.filter(Boolean).length;

describe('initialSen', () => {
  it('Sen 1 đầy, Sen 2 có 18 người, Sen 3 trống', () => {
    const rng = mulberry32(7);
    expect(count(initialSen(0, rng))).toBe(INITIAL_FILL[0]);
    expect(count(initialSen(1, rng))).toBe(18);
    expect(count(initialSen(2, rng))).toBe(0);
    expect(SEATS).toBe(32); // 4 hàng x 8 chỗ
  });
  it('cùng hạt giống thì ra cùng kết quả', () => {
    expect(initialSen(1, mulberry32(5))).toEqual(initialSen(1, mulberry32(5)));
  });
  it('người ngồi có đủ 6 nhân vật, màu áo hợp lệ, tên có xưng hô thì đúng nhân vật', () => {
    const rng = mulberry32(11);
    const seen = new Set<string>();
    const prefix = { anh: 'Anh ', chi: 'Chị ', chu: 'Chú ', co: 'Cô ', ong: 'Ông ', ba: 'Bà ' } as const;
    for (let i = 0; i < 60; i += 1)
      for (const o of initialSen(0, rng)) {
        if (!o) continue;
        seen.add(o.nv);
        expect(NHAN_VAT).toContain(o.nv);
        expect(o.look).toBeGreaterThanOrEqual(0);
        expect(o.look).toBeLessThan(LOOKS);
        for (const [nv, p] of Object.entries(prefix)) if (o.ten.startsWith(p)) expect(o.nv).toBe(nv);
        if (o.ten.startsWith('Diệu') || o.ten.startsWith('Tịnh')) expect(['chi', 'co', 'ba']).toContain(o.nv);
      }
    expect(seen.size).toBe(6);
  });
});

describe('tick', () => {
  it('không bao giờ đuổi người được giữ chỗ và không vượt sức chứa', () => {
    const rng = mulberry32(42);
    let seats = initialSen(1, rng);
    seats[8] = { nv: 'anh', look: 0, ten: 'Bạn' };
    for (let i = 0; i < 2000; i += 1) {
      seats = tick(seats, rng, [8]);
      expect(seats[8]?.ten).toBe('Bạn');
      expect(count(seats)).toBeLessThanOrEqual(SEATS);
    }
  });
  it('chỗ trống được giữ (người khác đang đứng dậy rời đi) thì không ai vào', () => {
    const rng = mulberry32(9);
    let seats = initialSen(2, rng); // Sen trống
    for (let i = 0; i < 500; i += 1) {
      seats = tick(seats, rng, [0, 5]);
      expect(seats[0]).toBeNull();
      expect(seats[5]).toBeNull();
    }
  });
  it('hội trường có người thì sau một thời gian có cả người vào lẫn người ra', () => {
    const rng = mulberry32(3);
    let seats = initialSen(1, rng);
    let joined = 0;
    let left = 0;
    for (let i = 0; i < 200; i += 1) {
      const before = count(seats);
      seats = tick(seats, rng);
      const after = count(seats);
      if (after > before) joined += 1;
      if (after < before) left += 1;
    }
    expect(joined).toBeGreaterThan(20);
    expect(left).toBeGreaterThan(20);
  });
  it('hội trường đầy thì chỉ có người rời, hội trường trống thì chỉ có người vào', () => {
    const rng = mulberry32(1);
    expect(count(tick(initialSen(0, rng), rng))).toBe(SEATS - 1);
    expect(count(tick(initialSen(2, rng), rng))).toBe(1);
  });
});

describe('seatNear', () => {
  it('ưu tiên chỗ trống ngay cạnh, cùng hàng', () => {
    const seats = initialSen(2, mulberry32(1));
    expect(seatNear(seats, 8)).toBe(9);
  });
  it('bên cạnh bị kín thì tìm chỗ gần nhất', () => {
    const seats = initialSen(2, mulberry32(1));
    seats[7] = seats[9] = { nv: 'ba', look: 2, ten: 'x' };
    const n = seatNear(seats, 8);
    expect(n).not.toBe(-1);
    expect(seats[n]).toBeNull();
  });
  it('hội trường đầy thì trả về -1', () => {
    const rng = mulberry32(2);
    expect(seatNear(initialSen(0, rng), 3)).toBe(-1);
  });
  it('không nhảy qua mép hàng: cột cuối hàng 0 kín cạnh thì lấy chỗ gần nhất cùng hàng', () => {
    const seats = initialSen(2, mulberry32(1));
    seats[COLS - 1] = seats[COLS - 2] = { nv: 'anh', look: 0, ten: 'x' };
    expect(seatNear(seats, COLS - 1)).toBe(COLS - 3);
  });
  it('bỏ qua chỗ đang có người giữ (đang đi vào, hay vừa đứng dậy mà chưa bước khỏi nệm)', () => {
    const seats = initialSen(2, mulberry32(1));
    seats[9] = { nv: 'chi', look: 1, ten: 'Minh Tâm' }; // người quen ngồi ở 9 (hàng 2, cột 2)
    expect(seatNear(seats, 9)).toBe(10);
    expect(seatNear(seats, 9, [10])).toBe(8);
    const n = seatNear(seats, 9, [8, 10]);
    expect([8, 9, 10]).not.toContain(n);
    expect(seats[n]).toBeNull();
  });
});

describe('giữ chỗ (seatFree)', () => {
  it('chọn được khi chỗ trống và chưa ai giữ', () => {
    const seats = initialSen(2, mulberry32(1));
    expect(seatFree(seats, 5)).toBe(true);
    expect(seatFree(seats, 5, [5])).toBe(false); // người khác đang giữ (cuốn kinh trên nệm)
    seats[5] = randomPerson(mulberry32(3));
    expect(seatFree(seats, 5)).toBe(false); // đã có người ngồi
  });
  it('ngoài Sen thì không chọn được', () => {
    const seats = initialSen(2, mulberry32(1));
    expect(seatFree(seats, -1)).toBe(false);
    expect(seatFree(seats, SEATS)).toBe(false);
  });
  it('người ngẫu nhiên có nhân vật, màu áo, tên hợp lệ', () => {
    const rng = mulberry32(9);
    for (let i = 0; i < 50; i++) {
      const p = randomPerson(rng);
      expect(NHAN_VAT).toContain(p.nv);
      expect(p.look).toBeGreaterThanOrEqual(0);
      expect(p.look).toBeLessThan(LOOKS);
      expect(p.ten.length).toBeGreaterThan(0);
    }
  });
});

describe('crowdDiff', () => {
  const a: Occupant = { nv: 'chi', look: 2, ten: 'Chị Lan' };
  const b: Occupant = { nv: 'ong', look: 0, ten: 'Ông Tám' };
  const me: Occupant = { nv: 'anh', look: 0, ten: 'Khoa' };
  it('người vào thì xoay lưng ngồi xuống, người ra thì đứng dậy rời đi', () => {
    const prev = [a, null, null, b];
    const next = [a, b, null, null];
    expect(crowdDiff(prev, next)).toEqual([
      { idx: 1, occ: b, dir: 'in' },
      { idx: 3, occ: b, dir: 'out' },
    ]);
  });
  it('bỏ qua chính mình (mình có người đi riêng)', () => {
    expect(crowdDiff([me, null], [null, me], [me])).toEqual([]);
  });
  it('không đổi thì không có gì', () => {
    const s = [a, null, b];
    expect(crowdDiff(s, s.slice())).toEqual([]);
  });
});
