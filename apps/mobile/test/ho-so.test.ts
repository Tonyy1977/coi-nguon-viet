import { describe, expect, it } from 'vitest';
import { NHOM_TUOI, gioiTinhCua, tenHienThi, tenTrongPhatDuong, xungHoTheo } from '../src/lib/hoSo';

describe('màn đầu: nhân vật suy ra từ giới tính + nhóm tuổi', () => {
  it('dưới 35 là Anh / Chị, 35–64 là Chú / Cô, từ 65 là Ông / Bà', () => {
    const nam = Object.fromEntries(NHOM_TUOI.map((t) => [t.key, xungHoTheo('nam', t.key)]));
    const nu = Object.fromEntries(NHOM_TUOI.map((t) => [t.key, xungHoTheo('nu', t.key)]));
    expect(nam).toEqual({ duoi18: 'anh', '18-24': 'anh', '25-34': 'anh', '35-44': 'chu', '45-54': 'chu', '55-64': 'chu', '65+': 'ong' });
    expect(nu).toEqual({ duoi18: 'chi', '18-24': 'chi', '25-34': 'chi', '35-44': 'co', '45-54': 'co', '55-64': 'co', '65+': 'ba' });
  });

  it('dữ liệu cũ chỉ có xưng hô: suy ra giới tính', () => {
    expect(['anh', 'chu', 'ong'].map((x) => gioiTinhCua(x as 'anh'))).toEqual(['nam', 'nam', 'nam']);
    expect(['chi', 'co', 'ba'].map((x) => gioiTinhCua(x as 'chi'))).toEqual(['nu', 'nu', 'nu']);
    expect(gioiTinhCua(null)).toBeUndefined();
  });
});

describe('tên hiển thị theo đạo', () => {
  const p = { ten: 'Khoa', xungHo: 'anh' as const, phapDanh: 'Minh Tâm', tenThanh: 'Giuse' };

  it('chỗ chung: tên; Công giáo ghép tên thánh trước; chưa có tên thì theo xưng hô', () => {
    expect(tenHienThi(p, 'phat')).toBe('Khoa');
    expect(tenHienThi(p, 'khong')).toBe('Khoa');
    expect(tenHienThi(p, 'cong')).toBe('Giuse Khoa');
    expect(tenHienThi({ ten: '  ', xungHo: 'ba' }, 'phat')).toBe('Bà');
    expect(tenHienThi({ ten: '', xungHo: null }, 'khong')).toBe('Bạn');
  });

  it('Phật đường: pháp danh (chỉ khi chọn Phật giáo), rồi tên, rồi theo xưng hô; không gắn nhãn "Phật tử"', () => {
    expect(tenTrongPhatDuong(p, 'phat')).toBe('Minh Tâm');
    expect(tenTrongPhatDuong(p, 'khong')).toBe('Khoa'); // chọn Khác vào chùa: không pháp danh
    expect(tenTrongPhatDuong(p, 'cong')).toBe('Khoa');
    expect(tenTrongPhatDuong({ ...p, phapDanh: ' ' }, 'phat')).toBe('Khoa');
    expect(tenTrongPhatDuong({ ten: '', xungHo: 'anh' }, 'phat')).toBe('Anh');
    expect(tenTrongPhatDuong({ ten: '', xungHo: 'ba', tenThanh: 'Maria' }, 'khong')).toBe('Bà');
  });
});

describe('người ảo trong Phật đường', () => {
  it('không ai mang tên "Phật tử": người chưa đặt tên hiện theo xưng hô của nhân vật', async () => {
    const { mulberry32, randomPerson } = await import('../src/lib/presence');
    const rng = mulberry32(7);
    const nhan: Record<string, string> = { anh: 'Anh', chi: 'Chị', chu: 'Chú', co: 'Cô', ong: 'Ông', ba: 'Bà' };
    let theoXungHo = 0;
    for (let i = 0; i < 400; i++) {
      const o = randomPerson(rng);
      expect(o.ten).not.toBe('Phật tử');
      expect(o.ten.length).toBeGreaterThan(0);
      if (o.ten === nhan[o.nv]) theoXungHo++;
    }
    expect(theoXungHo).toBeGreaterThan(0);
  });
});
