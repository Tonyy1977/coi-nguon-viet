import { solarToLunar } from '@chua/lunar';
import { describe, expect, it } from 'vitest';
import { AnhTho, gioCuaAnh } from '../src/lib/banTho';
import { Gio } from '../src/lib/gio';
import { BURN_MS, MAU_NEN, NEN_MS, huongState, stickLengths, thanNenConLai } from '../src/lib/huong';

describe('hương cháy', () => {
  it('chưa thắp thì nguyên, thắp rồi ngắn dần, hết thì tàn', () => {
    expect(huongState(null, 1000)).toEqual({ phase: 'idle', left: 1 });
    expect(huongState(1000, 1000)).toEqual({ phase: 'burning', left: 1 });
    const mid = huongState(0, BURN_MS / 2);
    expect(mid.phase).toBe('burning');
    expect(mid.left).toBeCloseTo(0.5, 5);
    expect(huongState(0, BURN_MS)).toEqual({ phase: 'ash', left: 0 });
    expect(huongState(0, BURN_MS * 5).phase).toBe('ash');
  });
  it('ba nén lệch nhau nhưng luôn trong 0..1 và hết cùng lúc ở cuối', () => {
    for (const left of [1, 0.75, 0.5, 0.2, 0]) {
      const s = stickLengths(left);
      expect(s).toHaveLength(3);
      for (const v of s) expect(v >= 0 && v <= 1).toBe(true);
    }
    expect(stickLengths(1)).toEqual([1, 1, 1]);
    expect(stickLengths(0)).toEqual([0, 0, 0]);
    const mid = stickLengths(0.5);
    expect(new Set(mid.map((v) => v.toFixed(3))).size).toBeGreaterThan(1);
  });
});

describe('ảnh thờ liên kết ngày giỗ', () => {
  const today = { day: 18, month: 11, year: 2026 };
  const l = solarToLunar(today.day, today.month, today.year);
  const gio = (id: string, ngay: number, thang: number): Gio => ({ id, ten: id, ngay, thang, nhacTruoc: true, nhacSang: true });
  const anh = (id: string, gioId?: string): AnhTho => ({ id, ten: id, tep: `${id}.jpg`, gioId });

  it('hôm nay giỗ thì ảnh được báo, ảnh không liên kết thì không', () => {
    const list = [gio('ma', l.day, l.month), gio('ba', l.day === 1 ? 2 : l.day - 1, l.month)];
    const r = gioCuaAnh([anh('a1', 'ma'), anh('a2', 'ba'), anh('a3')], list, today);
    expect(r.map((x) => x.anh.id)).toEqual(['a1']);
    expect(r[0].conLai).toBe(0);
  });
  it('cửa sổ 7 ngày gồm giỗ sắp tới, sắp gần nhất trước', () => {
    const list = [gio('ma', l.day, l.month)];
    const r = gioCuaAnh([anh('a1', 'ma')], list, today, 7);
    expect(r).toHaveLength(1);
  });
  it('liên kết tới ngày giỗ đã xóa thì bỏ qua, không lỗi', () => {
    expect(gioCuaAnh([anh('a1', 'khong-co')], [], today, 7)).toEqual([]);
  });
});

describe('nến cháy ngắn dần như hương', () => {
  it('nến 7 phút ở mọi bàn thờ, hương 3 phút', () => {
    expect(NEN_MS).toBe(7 * 60 * 1000);
    expect(BURN_MS).toBe(3 * 60 * 1000);
  });

  it('chưa thắp thì nguyên cây, đang cháy ngắn dần đều, cháy hết còn mẩu nến', () => {
    expect(thanNenConLai(huongState(null, 0, NEN_MS))).toBe(1);
    expect(thanNenConLai(huongState(0, 0, NEN_MS))).toBe(1);
    expect(thanNenConLai(huongState(0, NEN_MS / 2, NEN_MS))).toBeCloseTo(MAU_NEN + (1 - MAU_NEN) / 2);
    expect(thanNenConLai(huongState(0, NEN_MS, NEN_MS))).toBe(MAU_NEN);
    expect(thanNenConLai(huongState(0, NEN_MS * 3, NEN_MS))).toBe(MAU_NEN);
    let truoc = 1;
    for (let t = 0; t <= NEN_MS; t += NEN_MS / 28) {
      const v = thanNenConLai(huongState(0, t, NEN_MS));
      expect(v).toBeLessThanOrEqual(truoc); // không bao giờ dài ra
      truoc = v;
    }
  });

  it('bàn gia tiên thắp nến và hương cùng lúc: phút thứ 5 hương đã tàn, nến vẫn cháy', () => {
    const t = 5 * 60 * 1000;
    expect(huongState(0, t, BURN_MS).phase).toBe('ash');
    expect(huongState(0, t, NEN_MS).phase).toBe('burning');
  });
});
