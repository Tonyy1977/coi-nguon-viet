import { describe, expect, it } from 'vitest';
import { BAN_THO_INITIAL, TUONG, chonTuong, tuongCuaDao, tuongHienTai } from '../src/lib/banTho';
import { NEN_MS } from '../src/lib/huong';
import { TON_GIAO } from '../src/lib/tonGiao';
import { BLANK, GiaChu, KHAN_TREN, fillVanKhan, vanKhanCuaDao } from '../src/lib/vankhan';
import { docFor } from '../src/lib/vankhan-doc';

const giaChu: GiaChu = { hoTen: 'Nguyễn Văn An', diaChi: '123 Bolsa Ave, Westminster, CA', xung: 'con' };
const trong: GiaChu = { hoTen: '', diaChi: '', xung: 'con' };
const lunar = { day: 17, month: 10, year: 2026 };
const solar = { day: 25, month: 11, year: 2026 };

describe('bàn thờ trên theo tôn giáo', () => {
  it('3 lựa chọn: Phật giáo, Công giáo, Khác; dòng Bàn thờ theo từng đạo', () => {
    expect(TON_GIAO.map((t) => t.label)).toEqual(['Phật giáo', 'Công giáo', 'Khác']);
    expect(TON_GIAO.map((t) => t.ban)).toEqual(['Phật, Quan Âm, Gia tiên', 'Chúa, Đức Mẹ, Gia tiên', 'Ngũ Vị Gia Thần, Gia tiên']);
    expect(tuongCuaDao('phat').map((t) => t.ten)).toEqual(['Thích Ca', 'Quan Âm']);
    expect(tuongCuaDao('cong').map((t) => t.ten)).toEqual(['Chúa', 'Đức Mẹ']);
    expect(tuongCuaDao('khong').map((t) => t.ten)).toEqual(['Ngũ tự']);
  });
  it('Phật giáo thắp hương, có hào quang tia; Công giáo thắp nến, sáng dịu; Ngũ tự thắp hương, không hào quang', () => {
    for (const t of TUONG) {
      if (t.dao === 'phat') expect([t.thap, t.haoQuang]).toEqual(['huong', 'tia']);
      if (t.dao === 'cong') expect([t.thap, t.haoQuang]).toEqual(['nen', 'diu']);
      if (t.dao === 'khong') expect([t.thap, t.haoQuang]).toEqual(['huong', 'khong']);
    }
    expect(NEN_MS).toBeGreaterThan(0);
  });
  it('chưa chọn thì hiện vị mặc định của đạo; mỗi đạo nhớ vị đã chọn riêng', () => {
    let bt = { ...BAN_THO_INITIAL };
    expect(tuongHienTai(bt, 'phat').id).toBe('quan-am'); // mặc định cũ
    expect(tuongHienTai(bt, 'cong').id).toBe('chua');
    expect(tuongHienTai(bt, 'khong').id).toBe('ngu-tu');
    bt = chonTuong(bt, TUONG.find((t) => t.id === 'duc-me')!);
    bt = chonTuong(bt, TUONG.find((t) => t.id === 'thich-ca')!);
    expect(tuongHienTai(bt, 'cong').id).toBe('duc-me');
    expect(tuongHienTai(bt, 'phat').id).toBe('thich-ca');
    expect(tuongHienTai(bt, 'khong').id).toBe('ngu-tu');
  });
  it('dữ liệu cũ (chỉ có tuong) vẫn dùng được', () => {
    expect(tuongHienTai({ tuong: 'thich-ca' }, 'phat').id).toBe('thich-ca');
    expect(tuongHienTai({ tuong: 'thich-ca' }, 'cong').id).toBe('chua');
  });
});

describe('bài khấn / cầu nguyện theo tôn giáo', () => {
  const txt = (id: Parameters<typeof fillVanKhan>[0], tonGiao: 'phat' | 'cong' | 'khong', extra = {}) =>
    fillVanKhan(id, { giaChu, lunar, solar, tonGiao, nguoiMat: 'Nguyễn Văn Ba', lanThu: 3, ...extra }).paragraphs.join('\n');

  it('mỗi đạo có bài riêng cho bàn thờ trên', () => {
    expect(KHAN_TREN).toEqual({ phat: 'le-phat', cong: 'cau-nguyen', khong: 'than-linh' });
    expect(vanKhanCuaDao('phat').map((v) => v.id)).toEqual(['le-phat', 'gia-tien', 'gio', 'than-tai', 'ong-tao']);
    expect(vanKhanCuaDao('cong').map((v) => v.title)).toEqual(['Cầu nguyện tại gia', 'Cầu cho ông bà', 'Ngày giỗ']);
    expect(vanKhanCuaDao('khong').map((v) => v.id)).toEqual(['than-linh', 'gia-tien', 'gio', 'than-tai', 'ong-tao']);
    // Thần Tài, Ông Táo: Công giáo không có
  });
  it('Phật giáo giữ nguyên câu niệm Phật', () => {
    expect(txt('gia-tien', 'phat')).toContain('Nam mô A Di Đà Phật');
    expect(txt('gio', 'phat')).toContain('mười phương chư Phật');
  });
  it('Công giáo: không có câu niệm Phật, mở đầu Dấu Thánh Giá, kết Amen, ghi ngày dương', () => {
    for (const id of ['cau-nguyen', 'gia-tien', 'gio'] as const) {
      const t = txt(id, 'cong');
      expect(t).not.toMatch(/Nam mô|Phật|Tín chủ/);
      expect(t.startsWith('Nhân danh Cha, và Con, và Thánh Thần. Amen.')).toBe(true);
      expect(t.endsWith('Amen.')).toBe(true);
      expect(t).not.toContain(BLANK);
    }
    expect(txt('gia-tien', 'cong')).toContain('ngày 25 tháng 11 năm 2026 (nhằm ngày 17 tháng 10 âm lịch)');
    expect(txt('gio', 'cong')).toContain('giỗ lần thứ 3 của Nguyễn Văn Ba');
  });
  it('Công giáo không bắt điền họ tên, địa chỉ gia chủ (bài không dùng)', () => {
    expect(fillVanKhan('cau-nguyen', { giaChu: trong, lunar, solar, tonGiao: 'cong' }).missing).toEqual([]);
    expect(fillVanKhan('gia-tien', { giaChu: trong, lunar, solar, tonGiao: 'cong' }).missing).toEqual([]);
    expect(fillVanKhan('gio', { giaChu: trong, lunar, solar, tonGiao: 'cong' }).missing).toEqual(['tên người được giỗ']);
  });
  it('Không theo đạo: khấn thần linh và gia tiên, không có câu niệm Phật', () => {
    for (const id of ['than-linh', 'gia-tien', 'gio'] as const) {
      const t = txt(id, 'khong');
      expect(t).not.toMatch(/Nam mô|Phật/);
      expect(t).toContain('Ngũ Vị Gia Thần');
      expect(t).toContain('Nguyễn Văn An');
      expect(t).not.toContain(BLANK);
    }
  });
  it('dựng bài dùng chung truyền đúng tôn giáo', () => {
    const now = new Date(2026, 10, 25);
    const d = docFor({ id: KHAN_TREN.cong, giaChu, gio: [], vanKhanRieng: [], tonGiao: 'cong', now });
    expect(d.title).toBe('Cầu nguyện tại gia');
    expect(d.paragraphs.join(' ')).toContain('ngày 25 tháng 11 năm 2026');
    const p = docFor({ id: 'gia-tien', giaChu, gio: [], vanKhanRieng: [], now });
    expect(p.paragraphs[0]).toBe('Nam mô A Di Đà Phật! (3 lần)');
  });
});
