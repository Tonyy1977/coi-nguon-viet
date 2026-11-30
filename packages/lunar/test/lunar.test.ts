import { describe, expect, it } from 'vitest';
import {
  CHI,
  TIET_KHI,
  addDays,
  canChiNgay,
  canChiYear,
  gioHoangDao,
  tietKhi,
  tietKhiTrongNam,
  daysInLunarMonth,
  jdFromSolar,
  lunarToSolar,
  observancesOn,
  solarFromJd,
  solarToLunar,
  upcomingObservances,
} from '../src';

const s = (year: number, month: number, day: number) => ({ day, month, year });

describe('ngày Julian', () => {
  it('đổi qua lại đúng', () => {
    for (const d of [s(2000, 1, 1), s(2026, 11, 18), s(1968, 1, 29), s(2100, 12, 31)]) {
      expect(solarFromJd(jdFromSolar(d.day, d.month, d.year))).toEqual(d);
    }
  });

  it('J2000 = 2451545 (12h ngày 1/1/2000)', () => {
    expect(jdFromSolar(1, 1, 2000)).toBe(2451545);
  });
});

describe('Tết Nguyên Đán (mùng 1 tháng Giêng)', () => {
  const expected: Array<[number, [number, number]]> = [
    [2020, [1, 25]],
    [2021, [2, 12]],
    [2022, [2, 1]],
    [2023, [1, 22]],
    [2024, [2, 10]],
    [2025, [1, 29]],
    [2026, [2, 17]],
    [2027, [2, 6]],
    [2028, [1, 26]],
    [2029, [2, 13]],
    // Trăng mới 2/2/2030 lúc 16:07 UTC = 23:07 giờ VN: Tết Việt sớm hơn Trung Quốc 1 ngày
    [2030, [2, 2]],
  ];
  for (const [year, [month, day]] of expected) {
    it(`Tết ${year} rơi vào ${day}/${month}/${year}`, () => {
      expect(lunarToSolar({ day: 1, month: 1, year, leap: false })).toEqual(s(year, month, day));
    });
  }
});

describe('các ngày lễ đã biết', () => {
  it('Vu Lan 2024: 18/8/2024 = 15/7', () => {
    expect(solarToLunar(18, 8, 2024)).toEqual({ day: 15, month: 7, year: 2024, leap: false });
  });

  it('Phật Đản 2025: 12/5/2025 = 15/4', () => {
    expect(solarToLunar(12, 5, 2025)).toEqual({ day: 15, month: 4, year: 2025, leap: false });
  });

  it('Rằm tháng Giêng 2026: 3/3/2026 = 15/1', () => {
    expect(solarToLunar(3, 3, 2026)).toEqual({ day: 15, month: 1, year: 2026, leap: false });
  });

  it('năm 2025 có tháng 6 nhuận, nên Vu Lan 2025 rơi vào 6/9/2025', () => {
    expect(solarToLunar(25, 7, 2025)).toEqual({ day: 1, month: 6, year: 2025, leap: true });
    expect(solarToLunar(23, 8, 2025)).toEqual({ day: 1, month: 7, year: 2025, leap: false });
    expect(solarToLunar(6, 9, 2025)).toEqual({ day: 15, month: 7, year: 2025, leap: false });
  });
});

describe('múi giờ UTC+7 khác UTC+8', () => {
  it('Tết Mậu Thân 1968: UTC+7 là 29/1, UTC+8 là 30/1', () => {
    expect(lunarToSolar({ day: 1, month: 1, year: 1968, leap: false }, 7)).toEqual(s(1968, 1, 29));
    expect(lunarToSolar({ day: 1, month: 1, year: 1968, leap: false }, 8)).toEqual(s(1968, 1, 30));
  });

  it('Tết 2030: Việt Nam 2/2, Trung Quốc (UTC+8) 3/2', () => {
    expect(lunarToSolar({ day: 1, month: 1, year: 2030, leap: false }, 7)).toEqual(s(2030, 2, 2));
    expect(lunarToSolar({ day: 1, month: 1, year: 2030, leap: false }, 8)).toEqual(s(2030, 2, 3));
  });
});

describe('tính nhất quán', () => {
  it('đổi dương -> âm -> dương trả về đúng ngày (2000-2040)', () => {
    let d = s(2000, 1, 1);
    const end = jdFromSolar(31, 12, 2040);
    while (jdFromSolar(d.day, d.month, d.year) <= end) {
      const l = solarToLunar(d.day, d.month, d.year);
      const back = lunarToSolar(l);
      expect(back).toEqual(d);
      d = addDays(d, 1);
    }
  });

  for (const tz of [7, 8]) {
    it(
      `ngày âm liên tục (UTC+${tz}): tăng 1 hoặc quay về 1, trong 1..30 (1901-2099)`,
      () => {
        let d = s(1901, 1, 1);
        let prev = solarToLunar(d.day, d.month, d.year, tz);
        const end = jdFromSolar(31, 12, 2099);
        while (jdFromSolar(d.day, d.month, d.year) < end) {
          d = addDays(d, 1);
          const cur = solarToLunar(d.day, d.month, d.year, tz);
          if (cur.day < 1 || cur.day > 30) {
            throw new Error(`ngày âm ngoài 1..30 tại ${d.day}/${d.month}/${d.year}: ${JSON.stringify(cur)}`);
          }
          if (cur.day === 1) {
            if (prev.day !== 29 && prev.day !== 30) {
              throw new Error(`tháng ngắn bất thường trước ${d.day}/${d.month}/${d.year}`);
            }
          } else if (cur.day !== prev.day + 1) {
            throw new Error(`ngày âm nhảy cóc tại ${d.day}/${d.month}/${d.year}`);
          }
          prev = cur;
        }
      },
      120000,
    );
  }

  it('hồi quy: 26/3/2009 ở UTC+8 là 30/2 (không phải ngày 0 của tháng 3)', () => {
    expect(solarToLunar(26, 3, 2009, 8)).toEqual({ day: 30, month: 2, year: 2009, leap: false });
    expect(solarToLunar(27, 3, 2009, 8)).toEqual({ day: 1, month: 3, year: 2009, leap: false });
  });

  it('mỗi tháng âm có 29 hoặc 30 ngày', () => {
    for (let m = 1; m <= 12; m += 1) {
      const n = daysInLunarMonth(m, 2026, false);
      expect([29, 30]).toContain(n);
    }
  });

  it('ngày âm không tồn tại trả về null', () => {
    // 2026 không có tháng 3 nhuận
    expect(lunarToSolar({ day: 1, month: 3, year: 2026, leap: true })).toBeNull();
    // 2025 có tháng 6 nhuận nhưng không có tháng 7 nhuận
    expect(lunarToSolar({ day: 1, month: 7, year: 2025, leap: true })).toBeNull();
    expect(lunarToSolar({ day: 1, month: 6, year: 2025, leap: true })).toEqual(s(2025, 7, 25));
  });
});

describe('Can Chi', () => {
  it('đặt tên năm đúng', () => {
    expect(canChiYear(2024)).toBe('Giáp Thìn');
    expect(canChiYear(2025)).toBe('Ất Tỵ');
    expect(canChiYear(2026)).toBe('Bính Ngọ');
    expect(canChiYear(1984)).toBe('Giáp Tý');
    expect(canChiYear(1968)).toBe('Mậu Thân');
  });
});

describe('addDays', () => {
  it('qua ranh giới tháng và năm', () => {
    expect(addDays(s(2026, 12, 31), 1)).toEqual(s(2027, 1, 1));
    expect(addDays(s(2026, 3, 1), -1)).toEqual(s(2026, 2, 28));
    expect(addDays(s(2028, 2, 28), 1)).toEqual(s(2028, 2, 29));
  });
});

describe('ngày lễ', () => {
  it('rằm và mùng 1 lặp hằng tháng', () => {
    const ids = observancesOn({ day: 15, month: 3, year: 2026, leap: false }).map((o) => o.id);
    expect(ids).toEqual(['ram']);
    const ids1 = observancesOn({ day: 1, month: 5, year: 2026, leap: false }).map((o) => o.id);
    expect(ids1).toEqual(['mung-1']);
  });

  it('Vu Lan vừa là lễ hằng năm vừa là rằm', () => {
    const ids = observancesOn({ day: 15, month: 7, year: 2025, leap: false }).map((o) => o.id);
    expect(ids).toContain('ram');
    expect(ids).toContain('vu-lan');
  });

  it('lễ hằng năm không rơi vào tháng nhuận', () => {
    const ids = observancesOn({ day: 19, month: 6, year: 2025, leap: true }).map((o) => o.id);
    expect(ids).not.toContain('quan-am-thanh-dao');
  });

  it('upcomingObservances tìm thấy Vu Lan 2025', () => {
    const list = upcomingObservances(s(2025, 8, 1), 60);
    const vuLan = list.find((x) => x.observances.some((o) => o.id === 'vu-lan'));
    expect(vuLan?.solar).toEqual(s(2025, 9, 6));
  });
});

describe('Can Chi ngày, giờ hoàng đạo, tiết khí (đối chiếu lịch vạn niên đã in)', () => {
  const ngay = (day: number, month: number, year: number) => ({ day, month, year });
  const ten = (ds: number[]) => ds.map((i) => CHI[i]).join(' ');
  it('Can Chi ngày', () => {
    expect(canChiNgay(ngay(1, 1, 2000))).toBe('Mậu Ngọ');
    expect(canChiNgay(ngay(17, 2, 2026))).toBe('Nhâm Tuất'); // mùng 1 Tết Bính Ngọ
    expect(canChiNgay(ngay(29, 11, 2026))).toBe('Đinh Mùi');
  });
  it('giờ hoàng đạo theo chi của ngày', () => {
    expect(ten(gioHoangDao(ngay(17, 2, 2026)))).toBe('Dần Thìn Tỵ Thân Dậu Hợi'); // ngày Tuất
    expect(ten(gioHoangDao(ngay(29, 11, 2026)))).toBe('Dần Mão Tỵ Thân Tuất Hợi'); // ngày Mùi
    expect(ten(gioHoangDao(ngay(1, 1, 2000)))).toBe('Tý Sửu Mão Ngọ Thân Dậu'); // ngày Ngọ
    // ngày nào cũng đúng 6 giờ
    for (let i = 0; i < 12; i += 1) expect(gioHoangDao(addDays(ngay(1, 1, 2026), i))).toHaveLength(6);
  });
  it('24 tiết khí năm 2026 theo giờ Việt Nam', () => {
    const ds = tietKhiTrongNam(2026).map((t) => `${t.ten} ${t.batDau.day}/${t.batDau.month}`);
    expect(ds).toEqual([
      'Tiểu Hàn 5/1', 'Đại Hàn 20/1', 'Lập Xuân 4/2', 'Vũ Thủy 18/2', 'Kinh Trập 5/3', 'Xuân Phân 20/3',
      'Thanh Minh 5/4', 'Cốc Vũ 20/4', 'Lập Hạ 5/5', 'Tiểu Mãn 21/5', 'Mang Chủng 5/6', 'Hạ Chí 21/6',
      'Tiểu Thử 7/7', 'Đại Thử 23/7', 'Lập Thu 7/8', 'Xử Thử 23/8', 'Bạch Lộ 7/9', 'Thu Phân 23/9',
      'Hàn Lộ 8/10', 'Sương Giáng 23/10', 'Lập Đông 7/11', 'Tiểu Tuyết 22/11', 'Đại Tuyết 7/12', 'Đông Chí 22/12',
    ]);
  });
  it('tiết của từng ngày: ngày tiết bắt đầu đã là tiết mới', () => {
    expect(TIET_KHI[tietKhi(ngay(21, 11, 2026))]).toBe('Lập Đông');
    expect(TIET_KHI[tietKhi(ngay(22, 11, 2026))]).toBe('Tiểu Tuyết');
    expect(TIET_KHI[tietKhi(ngay(29, 11, 2026))]).toBe('Tiểu Tuyết');
    for (const y of [2025, 2027, 2030]) expect(tietKhiTrongNam(y)).toHaveLength(24);
  });
});
