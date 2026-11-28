import { solarToLunar } from '@chua/lunar';
import { describe, expect, it } from 'vitest';
import { Gio } from '../src/lib/gio';
import { GiaChu } from '../src/lib/vankhan';
import { docFor } from '../src/lib/vankhan-doc';

const giaChu: GiaChu = { hoTen: 'Nguyễn Văn An', diaChi: '123 Bolsa Ave, Westminster, CA', xung: 'con' };
const now = new Date(2026, 10, 18); // 18/11/2026
const l = solarToLunar(18, 11, 2026);
const gio: Gio[] = [{ id: 'g1', ten: 'Má', tenDayDu: 'Nguyễn Thị Bé', ngay: l.day, thang: l.month, namMat: 2020, nhacTruoc: true, nhacSang: true, xung: 'cháu' }];
const base = { giaChu, gio, vanKhanRieng: [], now };

describe('dựng văn khấn dùng chung', () => {
  it('bài gia tiên điền tên gia chủ, không thiếu gì', () => {
    const d = docFor({ ...base, id: 'gia-tien' });
    expect(d.missing).toEqual([]);
    expect(d.paragraphs.join('\n')).toContain('Nguyễn Văn An');
  });
  it('bài giỗ lấy đúng người, xưng riêng và giỗ lần thứ mấy', () => {
    const d = docFor({ ...base, id: 'gio', gioId: 'g1' });
    expect(d.missing).toEqual([]);
    const t = d.paragraphs.join('\n');
    expect(t).toContain('Nguyễn Thị Bé');
    expect(t).toContain('giỗ lần thứ 6'); // 2026 - 2020
    expect(t).toContain('Cháu kính lạy');
  });
  it('bài giỗ mà không chỉ ra giỗ nào thì báo thiếu tên người, không lỗi', () => {
    const d = docFor({ ...base, id: 'gio' });
    expect(d.missing).toContain('tên người được giỗ');
  });
  it('bài tự soạn đã xóa thì báo nhẹ nhàng', () => {
    expect(docFor({ ...base, id: 'rieng', riengId: 'khong-co' }).paragraphs[0]).toContain('không còn');
  });
  it('bài tự soạn dùng chỗ tự điền', () => {
    const d = docFor({ ...base, id: 'rieng', riengId: 'r1', vanKhanRieng: [{ id: 'r1', title: 'Khấn nhà', body: 'Con là {ten}.' }] });
    expect(d.paragraphs[0]).toBe('Con là Nguyễn Văn An.');
  });
});
