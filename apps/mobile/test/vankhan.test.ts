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
  it('xưng "em", "tôi" (Khoa thêm 30/11/2026): cả câu kính lạy, tín chủ và "chúng ..."', () => {
    const a = fillVanKhan('gia-tien', { giaChu: { ...giaChu, xung: 'em' }, lunar: ram }).paragraphs.join('\n');
    expect(a).toContain('Em kính lạy Tổ tiên');
    expect(a).toContain('Tín chủ em là Nguyễn Văn An');
    expect(a).toContain('Chúng em lễ bạc tâm thành');
    const b = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Anh Hai', xung: 'tôi' }).paragraphs.join('\n');
    expect(b).toContain('Tôi kính lạy Tổ tiên nội ngoại, hương linh Anh Hai.');
    expect(b).toContain('Tín chủ tôi là');
    expect(b).toContain('Chúng tôi lễ bạc tâm thành');
  });
  it('bài giỗ: câu lạy chư Phật luôn xưng "con", câu lạy người mất theo xưng đã chọn', () => {
    for (const xung of ['cháu', 'em', 'tôi'] as const) {
      const t = fillVanKhan('gio', { giaChu, lunar: ram, nguoiMat: 'Bà ngoại', xung }).paragraphs;
      expect(t[1]).toBe('Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.');
      expect(t[2].startsWith(`${xung.charAt(0).toUpperCase()}${xung.slice(1)} kính lạy Tổ tiên`)).toBe(true);
    }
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

describe('văn khấn Thần Tài, Ông Táo (tự điền ngày)', () => {
  const ngay = (day: number, month: number) => ({ day, month, year: 2026 });
  const noi = (d: { paragraphs: string[] }) => d.paragraphs.join(' ');
  it('Thần Tài theo ngày: mùng 2, 16, mùng 1, Rằm, vía mùng 10 tháng Giêng, ngày thường', () => {
    expect(noi(fillVanKhan('than-tai', { giaChu, lunar: ngay(2, 10), tonGiao: 'phat' }))).toContain('Nhân ngày mùng Hai, con thành tâm');
    expect(noi(fillVanKhan('than-tai', { giaChu, lunar: ngay(16, 10), tonGiao: 'phat' }))).toContain('Nhân ngày Mười sáu, con thành tâm');
    expect(noi(fillVanKhan('than-tai', { giaChu, lunar: ngay(15, 10), tonGiao: 'phat' }))).toContain('Nhân ngày Rằm, con thành tâm');
    expect(noi(fillVanKhan('than-tai', { giaChu, lunar: ngay(10, 1), tonGiao: 'phat' }))).toContain('Nhân ngày vía Thần Tài mùng Mười tháng Giêng');
    const thuong = noi(fillVanKhan('than-tai', { giaChu, lunar: ngay(9, 10), tonGiao: 'phat' }));
    expect(thuong).toContain('. Con thành tâm sắm sửa');
    expect(thuong).toContain('Tín chủ con là Nguyễn Văn An, ngụ tại 123 Bolsa Ave, Westminster, CA');
    expect(thuong).toContain('ngài Thần Tài vị tiền, ngài Thổ Địa');
  });
  it('Phật giáo mở và kết bằng câu niệm Phật; Khác khấn thần linh, không niệm Phật', () => {
    const p = fillVanKhan('than-tai', { giaChu, lunar: ngay(2, 10), tonGiao: 'phat' }).paragraphs;
    expect(p[0]).toBe('Nam mô A Di Đà Phật! (3 lần)');
    expect(p[p.length - 1]).toBe('Nam mô A Di Đà Phật! (3 lần)');
    const k = fillVanKhan('ong-tao', { giaChu, lunar: ngay(2, 10), tonGiao: 'khong' }).paragraphs;
    expect(k[0]).toBe('Kính lạy Hoàng thiên Hậu thổ, chư vị Tôn thần.');
    expect(noi({ paragraphs: k })).not.toContain('Nam mô');
  });
  it('Ông Táo: ngày 23 tháng Chạp là bài tiễn ông Táo về trời; ngày khác là bài thường', () => {
    const tien = fillVanKhan('ong-tao', { giaChu, lunar: ngay(23, 12), tonGiao: 'phat' });
    expect(tien.title).toBe('Tiễn ông Táo về trời');
    expect(noi(tien)).toContain('Táo quân về chầu Trời');
    expect(noi(tien)).toContain('cá chép');
    const thuong = fillVanKhan('ong-tao', { giaChu, lunar: ngay(1, 11), tonGiao: 'khong' });
    expect(thuong.title).toBe('Ông Táo');
    expect(noi(thuong)).toContain('Nhân ngày mùng Một, con thành tâm');
    expect(noi(thuong)).toContain('Đông trù Tư mệnh Táo phủ Thần quân');
  });
  it('thiếu họ tên, địa chỉ thì để trống và nhắc điền', () => {
    const d = fillVanKhan('than-tai', { giaChu: { hoTen: '', diaChi: '', xung: 'con' }, lunar: ngay(2, 10), tonGiao: 'phat' });
    expect(d.missing).toEqual(['họ tên của bạn', 'địa chỉ']);
    expect(noi(d)).toContain(BLANK);
  });
});
