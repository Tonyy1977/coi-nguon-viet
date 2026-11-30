/**
 * Chỉnh ảnh thờ trước khi lưu (Khoa 30/11/2026: ảnh chụp lại hay bị lệch, nghiêng, không vuông vức): cắt đúng khung ảnh thờ 3:4,
 * xoay 90°, nghiêng cho thẳng, phóng to, dời. Toán thuần, không đụng React Native (chạy thử bằng vitest).
 *
 * Quy ước: ảnh W x H (điểm ảnh, đã xoay 90° theo lựa chọn) hiện giữa khung cắt fw x fh (điểm màn hình), phóng k điểm màn hình
 * mỗi điểm ảnh, nghiêng `deg` độ (dương là theo chiều kim đồng hồ, như CSS và expo-image-manipulator), tâm ảnh lệch tâm khung
 * (tx, ty) điểm màn hình. Trục y hướng xuống.
 */

/** Khung ảnh thờ: rộng / cao. */
export const TY_LE_KHUNG = 3 / 4;
/** Nghiêng tối đa mỗi bên (độ): đủ cho ảnh chụp lệch tay; lệch nhiều hơn thì xoay 90° trước. */
export const NGHIENG_MAX = 20;
/** Phóng to tối đa so với vừa khít khung. */
export const PHONG_MAX = 4;
/** Ảnh lưu ra rộng tối đa (điểm ảnh): đủ nét cho khung ảnh thờ, file nhẹ. */
export const RONG_LUU = 900;

const rad = (d: number) => (d * Math.PI) / 180;

/** Cỡ nhỏ nhất (điểm màn hình mỗi điểm ảnh) để ảnh nghiêng `deg` vẫn phủ kín khung khi tâm ảnh trùng tâm khung. */
export function tyLePhu(W: number, H: number, fw: number, fh: number, deg: number): number {
  const c = Math.abs(Math.cos(rad(deg)));
  const s = Math.abs(Math.sin(rad(deg)));
  return Math.max((fw * c + fh * s) / W, (fw * s + fh * c) / H);
}

/**
 * Dời ảnh mà khung vẫn nằm gọn trong ảnh (không lộ góc trống): trả về độ dời hợp lệ gần nhất với (tx, ty). Tính trong hệ trục
 * của ảnh (đã nghiêng): bốn góc khung phải nằm trong ảnh.
 */
export function kepDich(W: number, H: number, fw: number, fh: number, deg: number, k: number, tx: number, ty: number): { tx: number; ty: number } {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  // độ dời đổi sang hệ trục ảnh, đơn vị điểm ảnh: u = R(-deg) t / k
  const ux = (c * tx + s * ty) / k;
  const uy = (-s * tx + c * ty) / k;
  const ac = Math.abs(c);
  const as = Math.abs(s);
  const mx = Math.max(0, W / 2 - (fw * ac + fh * as) / (2 * k));
  const my = Math.max(0, H / 2 - (fw * as + fh * ac) / (2 * k));
  const vx = Math.min(mx, Math.max(-mx, ux));
  const vy = Math.min(my, Math.max(-my, uy));
  // trở lại hệ màn hình: t = k R(deg) u
  return { tx: k * (c * vx - s * vy), ty: k * (s * vx + c * vy) };
}

/**
 * Vùng cắt trong ảnh đã xoay (rotate của expo-image-manipulator xoay quanh tâm, nới canvas vừa khít ảnh nghiêng: web, iOS,
 * Android). W2 x H2 là cỡ canvas đọc từ ảnh vừa xoay; nếu thư viện không nới canvas thì nhận ra theo tỉ lệ và vẫn tính đúng.
 * Trả về số nguyên, nằm gọn trong canvas.
 */
export function vungCat(
  W: number,
  H: number,
  fw: number,
  fh: number,
  deg: number,
  k: number,
  tx: number,
  ty: number,
  W2: number,
  H2: number,
): { originX: number; originY: number; width: number; height: number } {
  const c = Math.abs(Math.cos(rad(deg)));
  const s = Math.abs(Math.sin(rad(deg)));
  const rongNoi = W * c + H * s;
  const caoNoi = W * s + H * c;
  const noi = Math.abs(W2 / H2 - rongNoi / caoNoi) <= Math.abs(W2 / H2 - W / H) + 1e-9;
  const d = noi ? W2 / rongNoi : W2 / W; // điểm ảnh canvas mỗi điểm ảnh gốc
  const w = Math.min(W2, (fw / k) * d);
  const h = Math.min(H2, (fh / k) * d);
  const cx = W2 / 2 - (tx / k) * d;
  const cy = H2 / 2 - (ty / k) * d;
  const x = Math.round(Math.min(W2 - w, Math.max(0, cx - w / 2)));
  const y = Math.round(Math.min(H2 - h, Math.max(0, cy - h / 2)));
  return { originX: x, originY: y, width: Math.max(1, Math.floor(Math.min(w, W2 - x))), height: Math.max(1, Math.floor(Math.min(h, H2 - y))) };
}

/** Khung cắt 3:4 lớn nhất trong vùng rộng `rong`, cao `cao`, chừa lề `le` mỗi bên. */
export function khungCat(rong: number, cao: number, le = 20): { fw: number; fh: number } {
  const fw = Math.max(60, Math.min(rong - 2 * le, (cao - 2 * le) * TY_LE_KHUNG));
  return { fw, fh: fw / TY_LE_KHUNG };
}
