import { describe, expect, it } from 'vitest';
import { lichNhac, traiHangNgay } from '../src/lib/nhac';
import type { Gio } from '../src/lib/gio';
import type { AppState } from '../src/lib/store';

// Lịch nhắc dùng chung cho app (đặt nhắc trên máy) và bản web (gửi lên máy chủ nhắc): phải ra đúng như app vẫn nhắc.
const now = new Date(2026, 10, 18, 12, 0); // 18/11/2026 12:00
const gio = (p: Partial<Gio>): Gio => ({ id: 'x', ten: 'Má', ngay: 20, thang: 10, namMat: 2023, nhacTruoc: true, nhacSang: true, ...p });
const st = (p: Partial<AppState>): AppState =>
  ({ notif: { mung1Ram: false, ngayVia: false, tungToi: false, chua: false }, gio: [], follows: [], muted: [], ...p }) as unknown as AppState;
const ngayGio = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

describe('lichNhac', () => {
  it('giỗ Má 20/10 âm (28/11/2026): trước 1 tuần lúc 9:00 và sáng hôm đó lúc 7:00', () => {
    const { mot, hangNgay } = lichNhac(st({ gio: [gio({})] }), now);
    expect(mot.map((n) => [ngayGio(n.when), n.title, n.body])).toEqual([
      ['21/11/2026 9:00', 'Còn 1 tuần nữa là giỗ Má', '28/11/2026'],
      ['28/11/2026 7:00', 'Hôm nay giỗ Má', '20/10 âm lịch'],
    ]);
    expect(hangNgay).toEqual([]);
  });

  it('tắt nhắc trước thì chỉ còn nhắc sáng; mốc trước 1 tuần đã qua thì bỏ', () => {
    expect(lichNhac(st({ gio: [gio({ nhacTruoc: false })] }), now).mot.map((n) => n.title)).toEqual(['Hôm nay giỗ Má']);
    const gan = new Date(2026, 10, 25, 12, 0); // còn 3 ngày
    expect(lichNhac(st({ gio: [gio({})] }), gan).mot.map((n) => n.title)).toEqual(['Hôm nay giỗ Má']);
  });

  it('mùng 1, rằm: nhắc 19:00 tối hôm trước; tắt cả hai thì không nhắc', () => {
    const { mot } = lichNhac(st({ notif: { mung1Ram: true, ngayVia: false, tungToi: false, chua: false } }), now);
    expect(mot.length).toBeGreaterThanOrEqual(3); // 60 ngày có chừng 4 lần mùng 1 / rằm
    for (const n of mot) {
      expect(n.title.startsWith('Mai là ')).toBe(true);
      expect(n.when.getHours()).toBe(19);
      expect(n.when.getTime()).toBeGreaterThan(now.getTime());
    }
    expect(lichNhac(st({}), now).mot).toEqual([]);
  });

  it('tụng kinh tối: 15 phút trước giờ tụng của chùa đang theo dõi, chùa tắt chuông thì thôi', () => {
    const notif = { mung1Ram: false, ngayVia: false, tungToi: true, chua: false };
    const { hangNgay } = lichNhac(st({ notif, follows: ['an-lac'] }), now); // An Lạc tụng 20:00
    expect(hangNgay).toHaveLength(1);
    expect(hangNgay[0]).toMatchObject({ hour: 19, minute: 45, body: '20:00 · vào Phật đường', url: '/phong-tung?id=an-lac' });
    expect(hangNgay[0].title.endsWith('sắp tụng kinh')).toBe(true);
    expect(lichNhac(st({ notif, follows: ['an-lac'], muted: ['an-lac'] }), now).hangNgay).toEqual([]);
  });
});

describe('traiHangNgay', () => {
  const list = [{ hour: 19, minute: 45, title: 'Tụng kinh', body: '' }];
  it('trải từng ngày, kể cả hôm nay nếu chưa tới giờ', () => {
    expect(traiHangNgay(list, now, 2).map((n) => ngayGio(n.when))).toEqual(['18/11/2026 19:45', '19/11/2026 19:45', '20/11/2026 19:45']);
  });
  it('giữ đường dẫn mở màn khi bấm (nhắc tụng kinh → Phật đường của chùa)', () => {
    const n = traiHangNgay([{ ...list[0], url: '/phong-tung?id=an-lac' }], now, 0);
    expect(n.map((x) => x.url)).toEqual(['/phong-tung?id=an-lac']);
    expect('url' in traiHangNgay(list, now, 0)[0]).toBe(false);
  });
  it('hôm nay đã qua giờ thì bắt đầu từ mai', () => {
    expect(traiHangNgay(list, new Date(2026, 10, 18, 20, 0), 1).map((n) => ngayGio(n.when))).toEqual(['19/11/2026 19:45']);
  });
});
