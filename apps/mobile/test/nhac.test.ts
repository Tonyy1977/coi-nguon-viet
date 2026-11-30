import { solarToLunar } from '@chua/lunar';
import { describe, expect, it } from 'vitest';
import { lichNhac, traiHangNgay } from '../src/lib/nhac';
import type { Gio } from '../src/lib/gio';
import type { AppState } from '../src/lib/store';

// Lịch nhắc dùng chung cho app (đặt nhắc trên máy) và bản web (gửi lên máy chủ nhắc): phải ra đúng như app vẫn nhắc.
const now = new Date(2026, 10, 18, 12, 0); // 18/11/2026 12:00
const gio = (p: Partial<Gio>): Gio => ({ id: 'x', ten: 'Má', ngay: 20, thang: 10, namMat: 2023, nhacTruoc: true, nhacSang: true, ...p });
const st = (p: Partial<AppState>): AppState =>
  ({ notif: { mung1Ram: false, ngayVia: false, tungToi: false, chua: false, thanTai: false, ongTao: false }, gio: [], follows: [], muted: [], tonGiao: 'phat', ...p }) as unknown as AppState;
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
    const { mot } = lichNhac(st({ notif: { mung1Ram: true, ngayVia: false, tungToi: false, chua: false, thanTai: false, ongTao: false } }), now);
    expect(mot.length).toBeGreaterThanOrEqual(3); // 60 ngày có chừng 4 lần mùng 1 / rằm
    for (const n of mot) {
      expect(n.title.startsWith('Mai là ')).toBe(true);
      expect(n.when.getHours()).toBe(19);
      expect(n.when.getTime()).toBeGreaterThan(now.getTime());
    }
    expect(lichNhac(st({}), now).mot).toEqual([]);
  });

  it('ngày lễ theo tôn giáo: Công giáo không nhắc mùng 1, Rằm, lễ Phật; nhắc lễ Công giáo', () => {
    const bat = { mung1Ram: true, ngayVia: true, tungToi: false, chua: false, thanTai: false, ongTao: false };
    const tieuDe = (tonGiao: string) => lichNhac(st({ notif: bat, tonGiao } as Partial<AppState>), now).mot.map((n) => `${ngayGio(n.when)} ${n.title}`);
    expect(tieuDe('cong')).toEqual([
      '21/11/2026 19:00 Mai là Lễ Chúa Kitô Vua',
      '23/11/2026 19:00 Mai là Các Thánh Tử Đạo Việt Nam',
      '28/11/2026 19:00 Mai là Chúa nhật I Mùa Vọng',
      '7/12/2026 19:00 Mai là Đức Mẹ Vô Nhiễm Nguyên Tội',
      '24/12/2026 19:00 Mai là Lễ Giáng Sinh',
      '26/12/2026 19:00 Mai là Lễ Thánh Gia Thất',
      '31/12/2026 19:00 Mai là Thánh Maria, Đức Mẹ Chúa Trời',
      '2/1/2027 19:00 Mai là Lễ Chúa Hiển Linh',
    ]);
    const phat = tieuDe('phat');
    expect(phat).toContain('22/12/2026 19:00 Mai là Rằm');
    expect(phat).toContain('24/12/2026 19:00 Mai là Vía Phật A Di Đà');
    expect(phat.some((t) => t.includes('Giáng Sinh'))).toBe(false);
    // Khác thấy cả hai
    const khac = tieuDe('khong');
    expect(khac).toContain('24/12/2026 19:00 Mai là Lễ Giáng Sinh');
    expect(khac).toContain('24/12/2026 19:00 Mai là Vía Phật A Di Đà');
  });

  it('tụng kinh tối: 15 phút trước giờ tụng của chùa đang theo dõi, chùa tắt chuông thì thôi', () => {
    const notif = { mung1Ram: false, ngayVia: false, tungToi: true, chua: false, thanTai: false, ongTao: false };
    const { hangNgay } = lichNhac(st({ notif, follows: ['an-lac'] }), now); // An Lạc tụng 20:00
    expect(hangNgay).toHaveLength(1);
    expect(hangNgay[0]).toMatchObject({ hour: 19, minute: 45, body: '20:00 · vào Phật đường', url: '/phong-tung?id=an-lac' });
    expect(hangNgay[0].title.endsWith('sắp tụng kinh')).toBe(true);
    expect(lichNhac(st({ notif, follows: ['an-lac'], muted: ['an-lac'] }), now).hangNgay).toEqual([]);
  });
});

describe('nhắc bàn Thần Tài, Ông Táo', () => {
  const tat = { mung1Ram: false, ngayVia: false, tungToi: false, chua: false, thanTai: false, ongTao: false };
  const am = (d: Date) => solarToLunar(d.getDate(), d.getMonth() + 1, d.getFullYear());
  const sau1Ngay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);

  it('Thần Tài: sáng mùng 2 và 16 âm lịch lúc 7:00, bấm vào mở bàn Thần Tài', () => {
    const { mot } = lichNhac(st({ notif: { ...tat, thanTai: true } }), now);
    const thang = mot.filter((n) => n.title.endsWith('cúng Thần Tài'));
    expect(thang).toHaveLength(4); // 60 ngày từ 18/11/2026: 16/10, 2/11, 16/11, 2/12 âm lịch
    for (const n of thang) {
      expect(n.when.getHours()).toBe(7);
      expect([2, 16]).toContain(am(n.when).day);
      expect(n.url).toBe('/ban-tho?ban=than-tai');
    }
    expect(thang[0].title).toBe('Hôm nay ngày 16 âm lịch: cúng Thần Tài');
    expect(thang[1].title).toBe('Hôm nay mùng 2 âm lịch: cúng Thần Tài');
  });

  it('vía Thần Tài (mùng 10 tháng Giêng) và ông Táo (23 tháng Chạp): 19:00 tối hôm trước', () => {
    const { mot } = lichNhac(st({ notif: { ...tat, thanTai: true, ongTao: true } }), now);
    const via = mot.filter((n) => n.title === 'Mai là vía Thần Tài (mùng 10 tháng Giêng)');
    const tao = mot.filter((n) => n.title === 'Mai 23 tháng Chạp: cúng ông Công ông Táo');
    expect(via).toHaveLength(1); // mùng 10 tháng Giêng Đinh Mùi 2027 (Bính Ngọ 2026 đã qua); mở app lại là tính tiếp năm sau
    expect(tao).toHaveLength(2); // 23 tháng Chạp Bính Ngọ (đầu 2027) và Đinh Mùi (đầu 2028)
    for (const n of via) {
      expect(n.when.getHours()).toBe(19);
      expect(am(sau1Ngay(n.when))).toMatchObject({ day: 10, month: 1, leap: false });
      expect(n.url).toBe('/ban-tho?ban=than-tai');
    }
    for (const n of tao) {
      expect(n.when.getHours()).toBe(19);
      expect(am(sau1Ngay(n.when))).toMatchObject({ day: 23, month: 12, leap: false });
      expect(n.url).toBe('/ban-tho?ban=ong-tao');
    }
  });

  it('chưa bật thì không nhắc; chọn Công giáo thì không nhắc dù đã bật (không có hai bàn này)', () => {
    expect(lichNhac(st({}), now).mot).toEqual([]);
    expect(lichNhac(st({ notif: { ...tat, thanTai: true, ongTao: true }, tonGiao: 'cong' }), now).mot).toEqual([]);
    const chiTao = lichNhac(st({ notif: { ...tat, ongTao: true }, tonGiao: 'khong' }), now).mot;
    expect(chiTao.every((n) => n.url === '/ban-tho?ban=ong-tao')).toBe(true);
    expect(chiTao.length).toBeGreaterThan(0);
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
