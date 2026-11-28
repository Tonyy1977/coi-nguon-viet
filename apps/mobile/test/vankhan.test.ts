import { describe, expect, it } from 'vitest';
import { BLANK, GiaChu, fillVanKhan, VAN_KHAN } from '../src/lib/vankhan';

const giaChu: GiaChu = { hoTen: 'Nguyễn Văn An', diaChi: '123 Bolsa Ave, Westminster, CA', xung: 'con' };
const ram = { day: 15, month: 10, year: 2026 };

describe('văn khấn tự điền', () => {
  it('điền đủ thông tin: không còn chỗ trống, không thiếu gì', () => {
    for (const v of VAN_KHAN) {
      const d = fillVanKhan(v.id, { giaChu, lunar: ram, nguoiMat: 'Nguyễn Thị Bé', lanThu: 3 });
      expect(d.missing).toEqual([]);
      expect(d.paragraphs.join('\n')).not.toContain(BLANK);
    }
  });
  it('tự điền ngày âm và năm Can Chi, không cần nhập ngày', () => {
    const d = fillVanKhan('le-phat', { giaChu, lunar: ram });
    expect(d.paragraphs.join('\n')).toContain('ngày 15 tháng 10 năm Bính Ngọ (âm lịch)');
  });
  it('gọi đúng loại ngày: mùng Một, Rằm, hoặc lễ', () => {
    expect(fillVanKhan('le-phat', { giaChu, lunar: { ...ram, day: 1 } }).paragraphs.join(' ')).toContain('ngày mùng Một');
    expect(fillVanKhan('le-phat', { giaChu, lunar: ram }).paragraphs.join(' ')).toContain('ngày Rằm');
    expect(fillVanKhan('le-phat', { giaChu, lunar: { ...ram, day: 19 } }).paragraphs.join(' ')).toContain('ngày lễ');
  });
  it('điền họ tên và địa chỉ của gia chủ', () => {
    const t = fillVanKhan('gia-tien', { giaChu, lunar: ram }).paragraphs.join('\n');
    expect(t).toContain('Tín chủ con là Nguyễn Văn An, ngụ tại 123 Bolsa Ave, Westminster, CA');
  });
  it('thiếu thông tin thì để chỗ trống và báo thiếu gì', () => {
    const d = fillVanKhan('gio', { giaChu: { hoTen: '', diaChi: ' ', xung: 'con' }, lunar: ram });
    expect(d.paragraphs.join('\n')).toContain(BLANK);
    expect(d.missing).toEqual(['họ tên của bạn', 'địa chỉ', 'tên người được giỗ']);
  });
  it('bài giỗ ghi tên người mất và giỗ lần thứ mấy', () => {
    const t = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Nguyễn Thị Bé', lanThu: 3 }).paragraphs.join('\n');
    expect(t).toContain('hương linh Nguyễn Thị Bé');
    expect(t).toContain('giỗ lần thứ 3 của Nguyễn Thị Bé');
  });
  it('không biết năm mất thì ghi "ngày giỗ", không bịa số lần', () => {
    const t = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Ông nội' }).paragraphs.join('\n');
    expect(t).toContain('nhằm ngày giỗ của Ông nội');
    expect(t).not.toContain('lần thứ');
  });
  it('xưng "cháu" theo gia chủ hoặc theo từng ngày giỗ', () => {
    const a = fillVanKhan('gia-tien', { giaChu: { ...giaChu, xung: 'cháu' }, lunar: ram }).paragraphs.join('\n');
    expect(a).toContain('Cháu kính lạy Tổ tiên');
    expect(a).toContain('Tín chủ cháu là');
    const b = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Bà ngoại', xung: 'cháu' }).paragraphs.join('\n');
    expect(b).toContain('Cháu kính lạy');
  });
  it('bài lễ Phật luôn xưng "con" với Phật', () => {
    const t = fillVanKhan('le-phat', { giaChu: { ...giaChu, xung: 'cháu' }, lunar: ram }).paragraphs;
    expect(t[1]).toBe('Con kính lạy mười phương chư Phật, chư Bồ Tát, chư Hiền Thánh Tăng.');
    expect(t.join('\n')).toContain('Tín chủ con là');
    expect(t.join('\n')).not.toContain('cháu');
  });
});

import { fillRieng } from '../src/lib/vankhan';

describe('bài văn khấn tự soạn', () => {
  const r = { id: 'r1', title: 'Khấn nhà mới', body: 'Con là {ten}, ở {diachi}.\n\n{ngay}, con xin dâng hương.\nNam mô A Di Đà Phật!' };
  it('điền tên, địa chỉ, ngày và tách đoạn theo dòng', () => {
    const d = fillRieng(r, { giaChu, lunar: ram });
    expect(d.missing).toEqual([]);
    expect(d.paragraphs).toEqual([
      'Con là Nguyễn Văn An, ở 123 Bolsa Ave, Westminster, CA.',
      'ngày 15 tháng 10 năm Bính Ngọ (âm lịch), con xin dâng hương.',
      'Nam mô A Di Đà Phật!',
    ]);
  });
  it('thiếu thông tin thì để chỗ trống và báo thiếu', () => {
    const d = fillRieng(r, { giaChu: { hoTen: '', diaChi: '', xung: 'con' }, lunar: ram });
    expect(d.missing).toEqual(['họ tên của bạn', 'địa chỉ']);
    expect(d.paragraphs[0]).toContain(BLANK);
  });
  it('bài không dùng chỗ điền thì không đòi thông tin', () => {
    const d = fillRieng({ id: 'x', title: '', body: 'Nam mô A Di Đà Phật' }, { giaChu: { hoTen: '', diaChi: '', xung: 'con' }, lunar: ram });
    expect(d.missing).toEqual([]);
    expect(d.title).toBe('Bài của tôi');
  });
});

describe('bài giỗ có năm sinh, năm mất', () => {
  const giaChu = { hoTen: 'Nguyễn Văn B', diaChi: 'Santa Ana', xung: 'con' as const };
  const ram = { day: 10, month: 10, year: 2026 };
  it('ghi sinh năm và mất năm khi có', () => {
    const t = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Nguyễn Văn An', namSinh: 1938, namMat: 2015 }).paragraphs.join('\n');
    expect(t).toContain('(sinh năm 1938, mất năm 2015)');
  });
  it('bỏ trống thì không thêm gì', () => {
    const t = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Nguyễn Văn An' }).paragraphs.join('\n');
    expect(t).not.toContain('sinh năm');
  });
});
