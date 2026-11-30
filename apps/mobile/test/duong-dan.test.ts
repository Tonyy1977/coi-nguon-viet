import { describe, expect, it } from 'vitest';
import { laDuongDanTrongApp } from '../src/lib/duongDan';

describe('đường dẫn đi kèm thông báo: chỉ mở màn trong app', () => {
  it('nhận đường dẫn trong app', () => {
    expect(laDuongDanTrongApp('/phong-tung?id=an-lac')).toBe(true);
    expect(laDuongDanTrongApp('/thanh-duong')).toBe(true);
    expect(laDuongDanTrongApp('/')).toBe(true);
  });
  it('không nhận trang ngoài, chuỗi lạ', () => {
    for (const u of ['//evil.example', 'https://evil.example', '/\\evil.example', '/a b', 'phong-tung', '', '/' + 'a'.repeat(200)]) {
      expect(laDuongDanTrongApp(u)).toBe(false);
    }
    expect(laDuongDanTrongApp(123)).toBe(false);
    expect(laDuongDanTrongApp(undefined)).toBe(false);
  });
});
