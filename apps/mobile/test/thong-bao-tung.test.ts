import { describe, expect, it } from 'vitest';
import { THONG_BAO_MAU, thongBaoLucNay, thongBaoTrangChu, thongBaoTungKinh } from '../src/lib/thongBao';

// chùa mẫu An Lạc tụng 20:00, Từ Bi 19:30, Giác Ngộ 20:30 (giờ trên máy)
const luc = (h: number, m: number) => new Date(2026, 10, 29, h, m, 0);

describe('thông báo chùa sắp tụng / đang tụng: bấm vào thẳng Phật đường', () => {
  it('15 phút trước giờ tụng: "sắp tụng", còn bao nhiêu phút', () => {
    const [tb, ...con] = thongBaoTungKinh(['an-lac'], luc(19, 50));
    expect(con).toHaveLength(0);
    expect(tb).toMatchObject({ loai: 'chua', templeId: 'an-lac', vaoPhatDuong: true, tieuDe: 'Chùa Demo An Lạc sắp tụng kinh', khi: 'Còn 10 phút' });
    expect(tb.moTa).toBe('Kinh Phổ Môn lúc 20:00. Bấm để vào Phật đường.');
  });
  it('trong giờ tụng (tới 1 tiếng): "đang tụng"', () => {
    expect(thongBaoTungKinh(['an-lac'], luc(20, 0))[0]).toMatchObject({ tieuDe: 'Chùa Demo An Lạc đang tụng kinh', khi: 'Đang tụng' });
    expect(thongBaoTungKinh(['an-lac'], luc(20, 59))).toHaveLength(1);
  });
  it('ngoài khung giờ thì không có', () => {
    expect(thongBaoTungKinh(['an-lac'], luc(19, 44))).toHaveLength(0);
    expect(thongBaoTungKinh(['an-lac'], luc(21, 0))).toHaveLength(0);
  });
  it('chỉ chùa đã kết nối', () => {
    expect(thongBaoTungKinh([], luc(20, 10))).toHaveLength(0);
    expect(thongBaoTungKinh(['an-lac', 'tu-bi', 'giac-ngo'], luc(20, 20)).map((t) => t.templeId)).toEqual(['an-lac', 'tu-bi', 'giac-ngo']);
  });
  it('lên đầu trang chủ và trang Thông báo; bài đăng mẫu của chùa vẫn mở trang chùa', () => {
    const chu = thongBaoTrangChu(['an-lac'], luc(19, 55));
    expect(chu[0].vaoPhatDuong).toBe(true);
    expect(chu.slice(1)).toEqual(THONG_BAO_MAU);
    expect(THONG_BAO_MAU.some((t) => t.vaoPhatDuong)).toBe(false);
    expect(thongBaoLucNay(['an-lac'], luc(19, 55))[0].id).toBe('tung-an-lac');
    expect(thongBaoTrangChu(['an-lac'], luc(12, 0))).toEqual(THONG_BAO_MAU);
  });
});
