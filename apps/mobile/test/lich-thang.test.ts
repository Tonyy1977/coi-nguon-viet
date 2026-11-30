import { TIET_KHI } from '@chua/lunar';
import { describe, expect, it } from 'vitest';
import type { Gio } from '../src/lib/gio';
import { CA_DAO, Y_TIET_KHI, caDaoCuaNgay, doiThang, giaDinhTrongThang, ngayNgan, oLichThang, tenTietKhi, tietHienTai } from '../src/lib/lichThang';
import type { SuKien } from '../src/lib/suKien';

describe('lịch tháng', () => {
  it('tháng 11/2026 khớp phác hoạ: bắt đầu Chủ nhật, 6 hàng, mùng 1 ghi "1/10", Rằm ngày 23', () => {
    const t = oLichThang(11, 2026);
    expect(t).toHaveLength(6);
    expect(t[0].map((o) => o && `${o.solar.day}:${o.chuAm}`)).toEqual([null, null, null, null, null, null, '1:23']);
    const o = t.flat().filter((x) => x !== null);
    expect(o).toHaveLength(30);
    expect(o.filter((x) => x.mung1).map((x) => [x.solar.day, x.chuAm])).toEqual([[9, '1/10']]);
    expect(o.filter((x) => x.ram).map((x) => x.solar.day)).toEqual([23]);
    expect(o.filter((x) => x.chuNhat).map((x) => x.solar.day)).toEqual([1, 8, 15, 22, 29]);
    expect(o.find((x) => x.solar.day === 29)?.chuAm).toBe('21');
    expect(t[5].map((x) => x?.solar.day ?? null)).toEqual([30, null, null, null, null, null, null]);
  });
  it('tháng nhuận ghi N, tháng 2 năm nhuận đủ 29 ngày', () => {
    const o = oLichThang(7, 2025).flat().filter((x) => x !== null);
    expect(o.find((x) => x.solar.day === 25)?.chuAm).toBe('1/6N');
    expect(oLichThang(2, 2028).flat().filter(Boolean)).toHaveLength(29);
    expect(oLichThang(2, 2027).flat().filter(Boolean)).toHaveLength(28);
  });
  it('đổi tháng qua năm', () => {
    expect(doiThang(12, 2026, 1)).toEqual({ thang: 1, nam: 2027 });
    expect(doiThang(1, 2027, -1)).toEqual({ thang: 12, nam: 2026 });
    expect(doiThang(6, 2026, -1)).toEqual({ thang: 5, nam: 2026 });
  });
  it('chấm giỗ, sinh nhật trên lịch tháng', () => {
    const gio: Gio[] = [{ id: 'g', ten: 'Ông nội', ngay: 15, thang: 11, nhacTruoc: true, nhacSang: true }];
    const sk: SuKien[] = [
      { id: 'e', loai: 'sinh-nhat', ten: 'Má', lich: 'duong', ngay: 23, thang: 12, nhacTruoc: true, nhacSang: true },
      { id: 'f', loai: 'khac', ten: 'Về nhà mới', lich: 'am', ngay: 1, thang: 11, nhacTruoc: true, nhacSang: true },
    ];
    expect([...giaDinhTrongThang(gio, sk, 12, 2026)]).toEqual([
      [23, ['Giỗ Ông nội', 'Sinh nhật Má']],
      [9, ['Về nhà mới']],
    ]);
    expect(giaDinhTrongThang(gio, sk, 11, 2026).size).toBe(0);
  });
});

describe('thẻ ngày', () => {
  it('tiết khí, nghĩa đủ cả 24 tiết, ngày ngắn', () => {
    expect(tenTietKhi({ day: 29, month: 11, year: 2026 })).toBe('Tiểu Tuyết');
    for (const t of TIET_KHI) expect(Y_TIET_KHI[t]).toBeTruthy();
    expect(ngayNgan({ day: 9, month: 12, year: 2026 })).toBe('T4, 09/12/2026');
    expect(ngayNgan({ day: 9, month: 12, year: 2026 }, false)).toBe('T4, 09/12');
    expect(tietHienTai({ day: 29, month: 11, year: 2026 })).toEqual({
      ten: 'Tiểu Tuyết',
      batDau: { day: 22, month: 11, year: 2026 },
      sau: { ten: 'Đại Tuyết', batDau: { day: 7, month: 12, year: 2026 } },
    });
    // đầu năm vẫn là Đông Chí của năm trước
    expect(tietHienTai({ day: 2, month: 1, year: 2027 })).toMatchObject({ ten: 'Đông Chí', batDau: { day: 22, month: 12, year: 2026 }, sau: { ten: 'Tiểu Hàn' } });
  });
  it('ca dao: mỗi ngày một câu, ngày sau khác ngày trước, không trùng câu', () => {
    const a = caDaoCuaNgay({ day: 29, month: 11, year: 2026 });
    expect(CA_DAO).toContain(a);
    expect(caDaoCuaNgay({ day: 30, month: 11, year: 2026 })).not.toBe(a);
    expect(new Set(CA_DAO).size).toBe(CA_DAO.length);
  });
});
