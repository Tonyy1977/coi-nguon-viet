import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANH_WEB_MAX, anhUri, coThuNho, luuAnh, thuNho, xoaAnh } from '../src/lib/anh.web';
import { anhDaiDien } from '../src/lib/anhDaiDien';
import { anhDaiDien as anhDaiDienWeb } from '../src/lib/anhDaiDien.web';

// Giả lập phần trình duyệt mà anh.web.ts dùng: bộ nhớ, ảnh, canvas.
class MemStorage {
  m = new Map<string, string>();
  full = false;
  getItem(k: string) {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    if (this.full) throw new Error('QuotaExceededError');
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

let mem: MemStorage;
let drawn: { w: number; h: number } | null;
const IMG = { w: 4032, h: 3024 };

class FakeImage {
  naturalWidth = IMG.w;
  naturalHeight = IMG.h;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(v: string) {
    setTimeout(() => (v.startsWith('bad:') ? this.onerror?.() : this.onload?.()), 0);
  }
}

beforeEach(() => {
  mem = new MemStorage();
  drawn = null;
  vi.stubGlobal('localStorage', mem);
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('document', {
    createElement: () => {
      const c = {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: () => (drawn = { w: c.width, h: c.height }) }),
        toDataURL: (type: string) => `data:${type};base64,${c.width}x${c.height}`,
      };
      return c;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('ảnh thờ trên bản web (anh.web.ts)', () => {
  it('thu nhỏ: cạnh dài tối đa 800, giữ tỉ lệ, không phóng to ảnh nhỏ', () => {
    expect(ANH_WEB_MAX).toBe(800);
    expect(coThuNho(4032, 3024)).toEqual({ w: 800, h: 600 });
    expect(coThuNho(1000, 3000)).toEqual({ w: 267, h: 800 });
    expect(coThuNho(600, 400)).toEqual({ w: 600, h: 400 });
  });

  it('lưu rồi mở lại được theo tên file; xóa thì mất', async () => {
    const tep = await luuAnh('data:image/png;base64,xyz', 'a1');
    expect(tep).toMatch(/^a1-\d+\.jpg$/);
    expect(drawn).toEqual({ w: 800, h: 600 });
    expect(anhUri(tep)).toBe('data:image/jpeg;base64,800x600');
    xoaAnh(tep);
    expect(anhUri(tep)).toBeNull();
  });

  it('không có tên file thì không có ảnh', () => {
    expect(anhUri(undefined)).toBeNull();
    expect(anhUri('khong-co.jpg')).toBeNull();
    expect(() => xoaAnh(undefined)).not.toThrow();
  });

  it('bộ nhớ đầy hay ảnh hỏng thì báo lỗi (màn thêm ảnh hiện "Chưa lưu được ảnh")', async () => {
    mem.full = true;
    await expect(luuAnh('data:image/png;base64,xyz', 'a2')).rejects.toThrow();
    mem.full = false;
    await expect(luuAnh('bad:anh', 'a3')).rejects.toThrow();
  });
});

describe('ảnh đại diện ở bước đầu', () => {
  it('điện thoại: giữ nguyên đường dẫn như cũ', async () => {
    expect(await anhDaiDien('file:///tmp/a.jpg')).toBe('file:///tmp/a.jpg');
  });
  it('web: thu nhỏ còn cạnh dài 320 để bộ nhớ trình duyệt không đầy', async () => {
    expect(await anhDaiDienWeb('data:image/png;base64,xyz')).toBe('data:image/jpeg;base64,320x240');
    expect(await thuNho('data:image/png;base64,xyz', 320)).toBe('data:image/jpeg;base64,320x240');
    await expect(anhDaiDienWeb('bad:anh')).rejects.toThrow();
  });
});
