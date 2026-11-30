import { describe, expect, it } from 'vitest';
import { kepDich, khungCat, tyLePhu, vungCat } from '../src/lib/suaAnh';

/** Bốn góc khung (đặt giữa màn) đổi sang toạ độ trong ảnh, gốc ở góc trái trên ảnh. */
function gocTrongAnh(W: number, H: number, fw: number, fh: number, deg: number, k: number, tx: number, ty: number) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [
    [-fw / 2, -fh / 2],
    [fw / 2, -fh / 2],
    [fw / 2, fh / 2],
    [-fw / 2, fh / 2],
  ].map(([x, y]) => {
    const vx = x - tx;
    const vy = y - ty;
    return [(c * vx + s * vy) / k + W / 2, (-s * vx + c * vy) / k + H / 2];
  });
}
const trongAnh = (W: number, H: number, pts: number[][]) => pts.every(([x, y]) => x >= -1e-6 && x <= W + 1e-6 && y >= -1e-6 && y <= H + 1e-6);

describe('chỉnh ảnh thờ: cắt 3:4, nghiêng, phóng, dời', () => {
  const W = 1536;
  const H = 2048;
  const fw = 300;
  const fh = 400;
  it('khung 3:4 lớn nhất trong vùng màn hình', () => {
    expect(khungCat(393, 600)).toEqual({ fw: 353, fh: 353 / 0.75 }); // máy hẹp: theo bề ngang
    expect(khungCat(500, 520)).toEqual({ fw: 360, fh: 480 }); // vùng thấp: theo chiều cao
    expect(khungCat(393, 400)).toEqual({ fw: 270, fh: 360 });
  });
  it('vừa khít: không nghiêng thì phủ đúng chiều chật hơn; nghiêng thì phóng thêm cho khỏi lộ góc', () => {
    expect(tyLePhu(W, H, fw, fh, 0)).toBeCloseTo(Math.max(fw / W, fh / H), 10);
    for (const deg of [-20, -7.5, 3, 12, 20]) {
      const k = tyLePhu(W, H, fw, fh, deg);
      expect(k).toBeGreaterThan(tyLePhu(W, H, fw, fh, 0));
      expect(trongAnh(W, H, gocTrongAnh(W, H, fw, fh, deg, k, 0, 0))).toBe(true);
      // nhỏ hơn chút là lộ góc
      expect(trongAnh(W, H, gocTrongAnh(W, H, fw, fh, deg, k * 0.98, 0, 0))).toBe(false);
    }
  });
  it('dời quá tay thì kéo về vừa mép, khung không bao giờ lộ góc trống; dời trong giới hạn thì giữ nguyên', () => {
    for (const deg of [0, 8, -15]) {
      const k = tyLePhu(W, H, fw, fh, deg) * 1.6;
      for (const [tx, ty] of [[500, 0], [-300, 900], [40, -20], [0, 0], [-2000, -2000]]) {
        const t = kepDich(W, H, fw, fh, deg, k, tx, ty);
        expect(trongAnh(W, H, gocTrongAnh(W, H, fw, fh, deg, k, t.tx, t.ty))).toBe(true);
      }
      const nho = kepDich(W, H, fw, fh, deg, k, 5, -4);
      expect(nho.tx).toBeCloseTo(5, 9);
      expect(nho.ty).toBeCloseTo(-4, 9);
    }
  });
  it('vùng cắt khớp đúng khung trên màn, cả khi ảnh đã thu nhỏ lúc xoay', () => {
    for (const deg of [0, 6, -13]) {
      const k = tyLePhu(W, H, fw, fh, deg) * 1.3;
      const t = kepDich(W, H, fw, fh, deg, k, 60, -45);
      const r = (deg * Math.PI) / 180;
      const W2 = W * Math.abs(Math.cos(r)) + H * Math.abs(Math.sin(r));
      const H2 = W * Math.abs(Math.sin(r)) + H * Math.abs(Math.cos(r));
      for (const d of [1, 0.5]) {
        const v = vungCat(W, H, fw, fh, deg, k, t.tx, t.ty, W2 * d, H2 * d);
        expect(v.originX).toBeCloseTo((W2 / 2 + (-fw / 2 - t.tx) / k) * d, -0.5);
        expect(v.originY).toBeCloseTo((H2 / 2 + (-fh / 2 - t.ty) / k) * d, -0.5);
        expect(v.width).toBeCloseTo((fw / k) * d, -0.5);
        expect(v.width / v.height).toBeCloseTo(3 / 4, 2);
        expect(v.originX + v.width).toBeLessThanOrEqual(W2 * d);
        expect(v.originY + v.height).toBeLessThanOrEqual(H2 * d);
      }
    }
  });
  it('thư viện không nới canvas khi xoay thì vẫn nhận ra, cắt giữa ảnh', () => {
    const k = tyLePhu(W, H, fw, fh, 10);
    const v = vungCat(W, H, fw, fh, 10, k, 0, 0, W, H);
    expect(v.originX + v.width / 2).toBeCloseTo(W / 2, -0.5);
    expect(v.originY + v.height / 2).toBeCloseTo(H / 2, -0.5);
  });
});
