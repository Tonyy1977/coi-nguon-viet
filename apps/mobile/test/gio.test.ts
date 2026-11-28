import { describe, expect, it } from 'vitest';
import { daysInLunarMonth } from '@chua/lunar';
import { Gio, fmtSolar, gioSapToi, solarOfGio, sapXepGio, thuTrongTuan } from '../src/lib/gio';

const today = { day: 18, month: 11, year: 2026 };
const mk = (p: Partial<Gio>): Gio => ({
  id: 'x', ten: 'x', ngay: 1, thang: 1, nhacTruoc: true, nhacSang: true, ...p,
});

describe('gioSapToi', () => {
  it('Má 20/10 âm, mất 2023: 28/11/2026, còn 10 ngày, giỗ lần 3', () => {
    const r = gioSapToi(mk({ ngay: 20, thang: 10, namMat: 2023 }), today)!;
    expect(fmtSolar(r.solar)).toBe('28/11/2026');
    expect(r.conLai).toBe(10);
    expect(r.lanThu).toBe(3);
  });

  it('Ông nội 3/12 âm rơi sang dương lịch năm sau: 10/01/2027', () => {
    const r = gioSapToi(mk({ ngay: 3, thang: 12, namMat: 2014 }), today)!;
    expect(fmtSolar(r.solar)).toBe('10/01/2027');
    expect(r.conLai).toBe(53);
    expect(r.lanThu).toBe(12);
  });

  it('không có năm mất thì không đếm lần thứ', () => {
    const r = gioSapToi(mk({ ngay: 8, thang: 2 }), today)!;
    expect(fmtSolar(r.solar)).toBe('15/03/2027');
    expect(r.conLai).toBe(117);
    expect(r.lanThu).toBeUndefined();
  });

  it('ngày giỗ đã qua trong năm âm này thì tính sang năm sau', () => {
    const r = gioSapToi(mk({ ngay: 5, thang: 3 }), today)!;
    expect(r.namAm).toBe(2027);
  });

  it('đúng hôm nay thì còn 0 ngày', () => {
    const r = gioSapToi(mk({ ngay: 10, thang: 10 }), today)!;
    expect(r.conLai).toBe(0);
  });

  it('năm mất = năm giỗ thì chưa có lần thứ (chưa tới giỗ đầu)', () => {
    const r = gioSapToi(mk({ ngay: 20, thang: 10, namMat: 2026 }), today)!;
    expect(r.lanThu).toBeUndefined();
  });
});

describe('ngày 30', () => {
  it('tháng chỉ có 29 ngày thì lùi về 29, tháng có 30 ngày giữ 30', () => {
    let found29 = false;
    let found30 = false;
    for (let y = 2020; y < 2040; y += 1) {
      const dim = daysInLunarMonth(5, y, false)!;
      const s = solarOfGio(30, 5, y)!;
      const last = solarOfGio(dim, 5, y)!;
      expect(s).toEqual(last);
      if (dim === 29) found29 = true;
      if (dim === 30) found30 = true;
    }
    expect(found29 && found30).toBe(true);
  });

  it('số đã lưu không bị ghi đè', () => {
    const g = mk({ ngay: 30, thang: 5 });
    gioSapToi(g, today);
    expect(g.ngay).toBe(30);
  });
});

describe('tháng nhuận', () => {
  it('giỗ luôn rơi vào tháng thường, kể cả năm có tháng 6 nhuận (2025)', () => {
    const regular = solarOfGio(10, 6, 2025)!;
    const leapStart = solarOfGio(1, 6, 2025)!;
    expect(regular.month).toBeLessThan(8);
    expect(leapStart.year).toBe(2025);
    // Tháng 6 thường bắt đầu trước tháng 6 nhuận ~30 ngày
    expect(regular.month * 31 + regular.day).toBeLessThan(7 * 31 + 25);
  });
});

describe('sapXepGio', () => {
  it('sắp theo gần nhất trước', () => {
    const list = sapXepGio(
      [
        mk({ id: 'a', ngay: 8, thang: 2 }),
        mk({ id: 'b', ngay: 20, thang: 10 }),
        mk({ id: 'c', ngay: 3, thang: 12 }),
      ],
      today,
    );
    expect(list.map((g) => g.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('thuTrongTuan', () => {
  it('18/11/2026 là thứ Tư, 28/11/2026 là thứ Bảy, 10/01/2027 là Chủ Nhật', () => {
    expect(thuTrongTuan(today)).toBe('Thứ Tư');
    expect(thuTrongTuan({ day: 28, month: 11, year: 2026 })).toBe('Thứ Bảy');
    expect(thuTrongTuan({ day: 10, month: 1, year: 2027 })).toBe('Chủ Nhật');
    expect(thuTrongTuan({ day: 15, month: 3, year: 2027 })).toBe('Thứ Hai');
  });
});
