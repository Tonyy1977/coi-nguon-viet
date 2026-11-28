import { describe, expect, it } from 'vitest';
import { xepNut } from '../src/lib/hopThoai';

// Hộp thoại bản web xếp nút như hộp thoại của iPhone (app dùng hộp thoại của máy).
describe('xepNut', () => {
  it('không có nút thì có một nút OK', () => {
    expect(xepNut(undefined)).toEqual({ ngang: false, nut: [{ text: 'OK' }] });
    expect(xepNut([])).toEqual({ ngang: false, nut: [{ text: 'OK' }] });
  });
  it('2 nút nằm ngang, nút Hủy bên trái (Xóa ngày giỗ, Gỡ ảnh thờ, Xóa tài khoản)', () => {
    const r = xepNut([
      { text: 'Xóa', style: 'destructive' as const },
      { text: 'Hủy', style: 'cancel' as const },
    ]);
    expect(r.ngang).toBe(true);
    expect(r.nut.map((b) => b.text)).toEqual(['Hủy', 'Xóa']);
  });
  it('3 nút xếp dọc, nút Hủy dưới cùng (Báo cáo hoặc chặn)', () => {
    const r = xepNut([
      { text: 'Hủy', style: 'cancel' as const },
      { text: 'Báo cáo' },
      { text: 'Chặn', style: 'destructive' as const },
    ]);
    expect(r.ngang).toBe(false);
    expect(r.nut.map((b) => b.text)).toEqual(['Báo cáo', 'Chặn', 'Hủy']);
  });
  it('1 nút thì xếp dọc', () => {
    expect(xepNut([{ text: 'OK' }]).ngang).toBe(false);
  });
});
