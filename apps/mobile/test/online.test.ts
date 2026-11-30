import { describe, expect, it } from 'vitest';
import { TEMPLES } from '../src/lib/mock';
import { DUONG_ONLINE, NHAN_LE_ONLINE, PHAT_DUONG_ONLINE, nhanChuaOnline, phatDuongCua } from '../src/lib/online';

describe('Phật đường online (phòng chung)', () => {
  it("id 'online' mở phòng chung, không phải chùa nào", () => {
    const t = phatDuongCua('online', TEMPLES);
    expect(t).toBe(PHAT_DUONG_ONLINE);
    expect(t.name).toBe('Phật đường online');
    expect(TEMPLES.some((x) => x.id === t.id)).toBe(false);
  });
  it('y như Phật đường của chùa mẫu: khung phát hiện ảnh Phật đường mẫu khi chưa có link', () => {
    expect(PHAT_DUONG_ONLINE.livestreamUrl).toBeNull();
    expect(PHAT_DUONG_ONLINE.phatDuongPhoto).toBe('mau');
  });
  it('id của chùa mở Phật đường chùa đó; id lạ hoặc không có thì chùa đầu danh sách như trước', () => {
    expect(phatDuongCua('tu-bi', TEMPLES).id).toBe('tu-bi');
    expect(phatDuongCua('khong-co', TEMPLES)).toBe(TEMPLES[0]);
    expect(phatDuongCua(undefined, TEMPLES)).toBe(TEMPLES[0]);
  });
  it('đường dẫn hai phòng chung', () => {
    expect(DUONG_ONLINE.phatDuong).toBe('/phong-tung?id=online');
    expect(DUONG_ONLINE.thanhDuong).toBe('/thanh-duong');
  });
});

describe('nhãn banner Đi chùa online ở trang chủ', () => {
  const luc = (h: number, m: number) => new Date(2026, 10, 30, h, m);
  it('trong giờ tụng (20:00 tới trước 21:00) là "Đang tụng kinh", còn lại báo giờ tụng', () => {
    expect(nhanChuaOnline(luc(19, 59))).toEqual({ chu: 'Tụng kinh 20:00', dang: false });
    expect(nhanChuaOnline(luc(20, 0))).toEqual({ chu: 'Đang tụng kinh', dang: true });
    expect(nhanChuaOnline(luc(20, 59))).toEqual({ chu: 'Đang tụng kinh', dang: true });
    expect(nhanChuaOnline(luc(21, 0))).toEqual({ chu: 'Tụng kinh 20:00', dang: false });
    expect(nhanChuaOnline(luc(8, 0), '07:30')).toEqual({ chu: 'Đang tụng kinh', dang: true });
    expect(NHAN_LE_ONLINE).toBe('Mở cửa 24/24');
  });
});
