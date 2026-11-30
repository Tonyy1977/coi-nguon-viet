import { solarToLunar } from '@chua/lunar';
import { describe, expect, it } from 'vitest';
import type { Gio } from '../src/lib/gio';
import { lichNhac } from '../src/lib/nhac';
import type { AppState } from '../src/lib/store';
import { type SuKien, chuLanThu, sapXepGiaDinh, soNgayThangDuong, suKienSapToi, tieuDeSuKien } from '../src/lib/suKien';

const d = (day: number, month: number, year: number) => ({ day, month, year });
const sk = (p: Partial<SuKien>): SuKien => ({ id: 'e1', loai: 'sinh-nhat', ten: 'Má', lich: 'duong', ngay: 15, thang: 3, nhacTruoc: true, nhacSang: true, ...p });

describe('sự kiện gia đình', () => {
  it('sinh nhật theo ngày dương, ghi tròn bao nhiêu tuổi', () => {
    const toi = suKienSapToi(sk({ nam: 1966 }), d(29, 11, 2026));
    expect(toi).toMatchObject({ solar: d(15, 3, 2027), conLai: 106, lanThu: 61 });
    expect(chuLanThu('sinh-nhat', toi?.lanThu)).toBe('tròn 61 tuổi');
    expect(suKienSapToi(sk({}), d(15, 3, 2027))).toMatchObject({ solar: d(15, 3, 2027), conLai: 0 });
    expect(suKienSapToi(sk({}), d(16, 3, 2027))?.solar).toEqual(d(15, 3, 2028));
  });
  it('sinh 29/2: năm không nhuận nhắc 28/2', () => {
    expect(suKienSapToi(sk({ ngay: 29, thang: 2 }), d(1, 1, 2027))?.solar).toEqual(d(28, 2, 2027));
    expect(suKienSapToi(sk({ ngay: 29, thang: 2 }), d(1, 1, 2028))?.solar).toEqual(d(29, 2, 2028));
    expect([1, 2, 4, 12].map(soNgayThangDuong)).toEqual([31, 29, 30, 31]);
  });
  it('sự kiện khác theo âm lịch: ra đúng ngày âm mỗi năm', () => {
    const e = sk({ loai: 'khac', ten: 'Ngày về nhà mới', lich: 'am', ngay: 10, thang: 3, nam: 2020 });
    const toi = suKienSapToi(e, d(29, 11, 2026))!;
    const l = solarToLunar(toi.solar.day, toi.solar.month, toi.solar.year);
    expect([l.day, l.month, l.year, l.leap]).toEqual([10, 3, 2027, false]);
    expect(chuLanThu('khac', toi.lanThu)).toBe('lần thứ 7');
  });
  it('tiêu đề và danh sách gộp với giỗ, gần nhất trước', () => {
    expect(tieuDeSuKien({ loai: 'cuoi', ten: 'Ba mẹ' })).toBe('Kỷ niệm cưới Ba mẹ');
    const gio: Gio[] = [{ id: 'g1', ten: 'Ông nội', ngay: 15, thang: 11, namMat: 2020, nhacTruoc: true, nhacSang: true }];
    const ds = sapXepGiaDinh(gio, [sk({ nam: 1966 }), sk({ id: 'e2', loai: 'cuoi', ten: 'Ba mẹ', ngay: 2, thang: 12, nam: 1990 })], d(29, 11, 2026));
    expect(ds.map((m) => [m.tieuDe, m.dongNgay, m.toi.conLai])).toEqual([
      ['Kỷ niệm cưới Ba mẹ', '2/12 dương lịch · 36 năm', 3],
      ['Giỗ Ông nội', '15 tháng 11 âm lịch · lần thứ 6', 24],
      ['Sinh nhật Má', '15/3 dương lịch · tròn 61 tuổi', 106],
    ]);
  });
  it('nhắc trước 1 tuần và sáng hôm đó, bấm vào mở tab Lịch âm', () => {
    const tat = { mung1Ram: false, ngayVia: false, tungToi: false, chua: false, thanTai: false, ongTao: false };
    const st = { notif: tat, gio: [], follows: [], muted: [], tonGiao: 'phat', suKien: [sk({ ngay: 10, thang: 12, nam: 1966 }), sk({ id: 'e3', loai: 'khac', ten: 'Ngày về nhà mới', ngay: 20, thang: 12, nhacTruoc: false })] } as unknown as AppState;
    const mot = lichNhac(st, new Date(2026, 10, 29, 12, 0)).mot.map((n) => [`${n.when.getDate()}/${n.when.getMonth() + 1} ${n.when.getHours()}:00`, n.title, n.body, n.url]);
    expect(mot).toEqual([
      ['3/12 9:00', 'Còn 1 tuần nữa là sinh nhật Má', '10/12/2026', '/lich'],
      ['10/12 7:00', 'Hôm nay sinh nhật Má', 'Tròn 60 tuổi', '/lich'],
      ['20/12 7:00', 'Hôm nay: Ngày về nhà mới', '20/12/2026', '/lich'],
    ]);
  });
});
