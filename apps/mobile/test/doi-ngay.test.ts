import { describe, expect, it } from 'vitest';
import {
  cachHomNay,
  canHoiNhuan,
  chuAm,
  chuDuong,
  coThangNhuan,
  doi,
  doiAmSangDuong,
  doiDuongSangAm,
  goLaiXong,
  goXong,
  laNgayDuong,
  nhapHomNay,
  nhapSauKhiDoiChieu,
} from '../src/lib/doiNgay';

describe('đổi ngày dương sang âm', () => {
  it('ngày thường và Tết', () => {
    const r = doiDuongSangAm('29', '11', '2026');
    expect(r.ok && chuAm(r.am)).toBe('21 tháng 10 năm Bính Ngọ');
    const tet = doiDuongSangAm('17', '2', '2026'); // Tết Bính Ngọ
    expect(tet.ok && tet.am).toEqual({ day: 1, month: 1, year: 2026, leap: false });
    const tet27 = doiDuongSangAm('6', '2', '2027'); // Tết Đinh Mùi
    expect(tet27.ok && chuAm(tet27.am)).toBe('1 tháng 1 năm Đinh Mùi');
  });
  it('tháng nhuận: năm Ất Tỵ 2025 nhuận tháng 6', () => {
    const r = doiDuongSangAm('25', '7', '2025');
    expect(r.ok && chuAm(r.am)).toBe('1 tháng 6 nhuận năm Ất Tỵ');
  });
  it('ngày không có, ô thiếu, năm ngoài khoảng', () => {
    expect(doiDuongSangAm('31', '4', '2026')).toEqual({ ok: false, loi: 'Ngày này không có trong lịch dương' });
    expect(doiDuongSangAm('29', '2', '2025')).toEqual({ ok: false, loi: 'Ngày này không có trong lịch dương' });
    expect(doiDuongSangAm('29', '2', '2024').ok).toBe(true);
    expect(doiDuongSangAm('', '2', '2024')).toEqual({ ok: false, loi: 'Nhập đủ ngày, tháng, năm' });
    expect(doiDuongSangAm('1', '1', '1800')).toEqual({ ok: false, loi: 'Năm từ 1900 đến 2100' });
    expect(laNgayDuong(0, 1, 2026)).toBe(false);
    expect(laNgayDuong(31, 12, 2026)).toBe(true);
  });
});

describe('đổi ngày âm sang dương', () => {
  it('ngày thường, kèm thứ trong tuần', () => {
    const r = doiAmSangDuong('21', '10', '2026', false);
    expect(r.ok && chuDuong(r.duong)).toBe('Chủ Nhật, 29/11/2026');
    const tet = doiAmSangDuong('1', '1', '2027', false);
    expect(tet.ok && tet.duong).toEqual({ day: 6, month: 2, year: 2027 });
  });
  it('tháng nhuận: chỉ tính khi năm đó có tháng nhuận ấy', () => {
    expect(coThangNhuan(6, 2025)).toBe(true);
    expect(coThangNhuan(5, 2025)).toBe(false);
    expect(coThangNhuan(6, 2026)).toBe(false);
    const nhuan = doiAmSangDuong('1', '6', '2025', true);
    expect(nhuan.ok && nhuan.duong).toEqual({ day: 25, month: 7, year: 2025 });
    const thuong = doiAmSangDuong('1', '6', '2025', false);
    expect(thuong.ok && thuong.duong).not.toEqual({ day: 25, month: 7, year: 2025 });
    // bật nhuận mà năm không có tháng nhuận đó: tính như tháng thường
    const khong = doiAmSangDuong('1', '6', '2026', true);
    expect(khong.ok && khong.am.leap).toBe(false);
  });
  it('ngày 30 của tháng thiếu, số ngoài khoảng', () => {
    // tìm một tháng thiếu (29 ngày) trong năm 2026 rồi thử ngày 30
    const thieu = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((m) => !doiAmSangDuong('30', String(m), '2026', false).ok)!;
    expect(doiAmSangDuong('30', String(thieu), '2026', false)).toEqual({ ok: false, loi: `Tháng ${thieu} năm Bính Ngọ chỉ có 29 ngày` });
    expect(doiAmSangDuong('31', '1', '2026', false)).toEqual({ ok: false, loi: 'Ngày âm từ 1 đến 30, tháng từ 1 đến 12' });
    expect(doiAmSangDuong('1', '13', '2026', false)).toEqual({ ok: false, loi: 'Ngày âm từ 1 đến 30, tháng từ 1 đến 12' });
  });
  it('đổi qua rồi đổi lại ra đúng ngày cũ (cả năm 2026)', () => {
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= 28; d += 3) {
        const a = doiDuongSangAm(String(d), String(m), '2026');
        if (!a.ok) throw new Error('lỗi');
        const b = doiAmSangDuong(String(a.am.day), String(a.am.month), String(a.am.year), a.am.leap);
        expect(b.ok && b.duong).toEqual({ day: d, month: m, year: 2026 });
      }
    }
  });
});

describe('ô nhập và đổi chiều', () => {
  const homNay = { day: 29, month: 11, year: 2026 };
  it('mở ra là hôm nay theo lịch của chiều đang đổi', () => {
    expect(nhapHomNay('duong-am', homNay)).toEqual({ o: { ngay: '29', thang: '11', nam: '2026' }, nhuan: false });
    expect(nhapHomNay('am-duong', homNay)).toEqual({ o: { ngay: '21', thang: '10', nam: '2026' }, nhuan: false });
    // hôm nay rơi vào tháng nhuận thì bật sẵn nhuận
    expect(nhapHomNay('am-duong', { day: 25, month: 7, year: 2025 })).toEqual({ o: { ngay: '1', thang: '6', nam: '2025' }, nhuan: true });
  });
  it('đổi chiều mang kết quả sang ô, đổi qua đổi lại giữ ngày', () => {
    const kq = doi('duong-am', { ngay: '25', thang: '7', nam: '2025' }, false);
    const sang = nhapSauKhiDoiChieu(kq, 'am-duong');
    expect(sang).toEqual({ o: { ngay: '1', thang: '6', nam: '2025' }, nhuan: true });
    const lai = nhapSauKhiDoiChieu(doi('am-duong', sang!.o, sang!.nhuan), 'duong-am');
    expect(lai).toEqual({ o: { ngay: '25', thang: '7', nam: '2025' }, nhuan: false });
    // đang lỗi thì giữ nguyên ô
    expect(nhapSauKhiDoiChieu(doi('duong-am', { ngay: '31', thang: '4', nam: '2026' }, false), 'am-duong')).toBeNull();
  });
  it('chỉ hỏi tháng nhuận khi cần', () => {
    expect(canHoiNhuan('am-duong', { ngay: '1', thang: '6', nam: '2025' })).toBe(true);
    expect(canHoiNhuan('duong-am', { ngay: '1', thang: '6', nam: '2025' })).toBe(false);
    expect(canHoiNhuan('am-duong', { ngay: '1', thang: '7', nam: '2025' })).toBe(false);
    expect(canHoiNhuan('am-duong', { ngay: '1', thang: '6', nam: '202' })).toBe(false);
    expect(canHoiNhuan('am-duong', { ngay: '1', thang: '', nam: '2025' })).toBe(false);
  });
  it('tự nhảy ô khi gõ xong', () => {
    expect(goXong('2', 31)).toBe(false); // có thể là 2x
    expect(goXong('3', 31)).toBe(false); // có thể là 30, 31
    expect(goXong('4', 31)).toBe(true); // ngày 4
    expect(goXong('3', 30)).toBe(false); // âm có ngày 30
    expect(goXong('1', 12)).toBe(false); // có thể là 10, 11, 12
    expect(goXong('2', 12)).toBe(true); // tháng 2
    expect(goXong('0', 12)).toBe(false); // gõ 05
    expect(goXong('12', 12)).toBe(true);
    expect(goXong('', 31)).toBe(false);
    // gõ lại đúng số đang có
    expect(goLaiXong('2', '2', 12)).toBe(true);
    expect(goLaiXong('1', '1', 12)).toBe(false); // có thể gõ tiếp 1x
    expect(goLaiXong('2', '12', 12)).toBe(false); // chữ có đổi, onChangeText lo
    expect(goLaiXong('Backspace', '2', 12)).toBe(false);
  });
  it('cách hôm nay bao lâu', () => {
    expect(cachHomNay(homNay, homNay)).toBe('hôm nay');
    expect(cachHomNay({ day: 30, month: 11, year: 2026 }, homNay)).toBe('ngày mai');
    expect(cachHomNay({ day: 28, month: 11, year: 2026 }, homNay)).toBe('hôm qua');
    expect(cachHomNay({ day: 26, month: 12, year: 2026 }, homNay)).toBe('còn 27 ngày');
    expect(cachHomNay({ day: 26, month: 11, year: 2026 }, homNay)).toBe('3 ngày trước');
    expect(cachHomNay({ day: 1, month: 1, year: 2030 }, homNay)).toBe('còn 1.129 ngày');
  });
});
