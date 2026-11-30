import { describe, expect, it } from 'vitest';
import { leSapToi, leTrongNgay, ngayLeCongGiao, phucSinh } from '../src/lib/ngayLe';

const d = (day: number, month: number, year: number) => ({ day, month, year });
const ten = (day: number, month: number, year: number, tg: 'phat' | 'cong' | 'khong', gop = true) =>
  leTrongNgay(d(day, month, year), tg, gop).map((l) => l.ten);

describe('lễ Công giáo theo lịch Phụng vụ Việt Nam', () => {
  it('Chúa nhật Phục Sinh', () => {
    expect([2024, 2025, 2026, 2027, 2028].map((y) => phucSinh(y))).toEqual([d(31, 3, 2024), d(20, 4, 2025), d(5, 4, 2026), d(28, 3, 2027), d(16, 4, 2028)]);
  });
  it('năm 2026 khớp lịch Phụng vụ Việt Nam (gcatholic.org)', () => {
    const lich: [string, number, number][] = [
      ['me-thien-chua', 1, 1], ['hien-linh', 4, 1], ['le-tro', 18, 2], ['giuse', 19, 3], ['truyen-tin', 25, 3], ['le-la', 29, 3],
      ['thu-sau-tuan-thanh', 3, 4], ['phuc-sinh', 5, 4], ['thang-thien', 17, 5], ['hien-xuong', 24, 5], ['minh-mau-thanh', 7, 6],
      ['phero-phaolo', 29, 6], ['duc-me-len-troi', 15, 8], ['cac-thanh', 1, 11], ['cac-dang', 2, 11], ['kito-vua', 22, 11],
      ['tu-dao-vn', 24, 11], ['mua-vong', 29, 11], ['vo-nhiem', 8, 12], ['giang-sinh', 25, 12], ['thanh-gia', 27, 12],
    ];
    for (const [id, day, month] of lich) expect([id, ngayLeCongGiao(2026, id)]).toEqual([id, d(day, month, 2026)]);
  });
  it('lễ dời ngày', () => {
    expect(ngayLeCongGiao(2028, 'giuse')).toEqual(d(20, 3, 2028)); // 19/3/2028 là Chúa nhật Mùa Chay
    expect(ngayLeCongGiao(2024, 'truyen-tin')).toEqual(d(8, 4, 2024)); // 25/3/2024 trong Tuần Thánh
    expect(ngayLeCongGiao(2024, 'vo-nhiem')).toEqual(d(9, 12, 2024)); // 8/12/2024 là Chúa nhật Mùa Vọng
    expect(ngayLeCongGiao(2027, 'hien-linh')).toEqual(d(3, 1, 2027));
    expect(ngayLeCongGiao(2028, 'hien-linh')).toEqual(d(2, 1, 2028));
    expect(ngayLeCongGiao(2022, 'thanh-gia')).toEqual(d(30, 12, 2022)); // Giáng Sinh 2022 là Chúa nhật
  });
  it('mồng Hai Tết kính nhớ tổ tiên', () => {
    expect(ten(7, 2, 2027, 'cong')).toEqual(['Kính nhớ Tổ tiên và Ông bà Cha mẹ']);
    expect(ten(27, 1, 2028, 'cong')).toEqual(['Kính nhớ Tổ tiên và Ông bà Cha mẹ']);
    expect(ten(7, 2, 2027, 'phat')).toEqual([]);
  });
});

describe('lọc theo tôn giáo', () => {
  it('25/12/2026: Giáng Sinh trùng vía Phật A Di Đà (17/11 âm)', () => {
    expect(ten(25, 12, 2026, 'phat')).toEqual(['Vía Phật A Di Đà']);
    expect(ten(25, 12, 2026, 'cong')).toEqual(['Lễ Giáng Sinh']);
    expect(ten(25, 12, 2026, 'khong')).toEqual(['Vía Phật A Di Đà', 'Lễ Giáng Sinh']);
  });
  it('mùng 1, Rằm chỉ có ở Phật giáo và Khác', () => {
    expect(ten(9, 12, 2026, 'phat')).toEqual(['Mùng 1 tháng 11']);
    expect(ten(9, 12, 2026, 'khong')).toEqual(['Mùng 1 tháng 11']);
    expect(ten(9, 12, 2026, 'cong')).toEqual([]);
    expect(ten(8, 8, 2025, 'phat')).toEqual(['Rằm tháng 6 nhuận']);
  });
  it('lễ chung ai cũng thấy, không lặp với mùng 1 / Rằm', () => {
    expect(ten(6, 2, 2027, 'phat')).toEqual(['Tết Nguyên Đán']);
    expect(ten(6, 2, 2027, 'phat', false)).toEqual(['Mùng 1 tháng 1', 'Tết Nguyên Đán']);
    expect(ten(6, 2, 2027, 'cong')).toEqual(['Tết Nguyên Đán']);
    expect(ten(26, 4, 2026, 'cong')).toEqual(['Giỗ Tổ Hùng Vương']);
    expect(ten(25, 9, 2026, 'cong')).toEqual(['Tết Trung Thu']);
    expect(ten(25, 9, 2026, 'phat')).toEqual(['Tết Trung Thu']);
  });
  it('sắp tới từ 29/11/2026', () => {
    const tom = (tg: 'phat' | 'cong') => leSapToi(d(29, 11, 2026), 30, tg).map((n) => `${n.solar.day}/${n.solar.month} ${n.le.map((l) => l.ten).join(' + ')}`);
    expect(tom('cong')).toEqual(['29/11 Chúa nhật I Mùa Vọng', '8/12 Đức Mẹ Vô Nhiễm Nguyên Tội', '25/12 Lễ Giáng Sinh', '27/12 Lễ Thánh Gia Thất']);
    expect(tom('phat')).toEqual(['9/12 Mùng 1 tháng 11', '23/12 Rằm tháng 11', '25/12 Vía Phật A Di Đà']);
  });
});
