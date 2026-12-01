/**
 * Supabase của Cội Nguồn Việt: tài khoản (hồ sơ) và hàng đợi Làm rõ ảnh (AI).
 *
 * Đặt hai biến lúc dựng app (file .env ở apps/mobile, xem supabase/HUONG_DAN_SUA_ANH.md):
 *   EXPO_PUBLIC_SUPABASE_URL  địa chỉ dự án, vd https://abcd.supabase.co
 *   EXPO_PUBLIC_SUPABASE_KEY  khoá công khai (sb_publishable_..., hoặc khoá anon cũ)
 * Khoá này được phép nằm trong app: quyền thật nằm ở RLS trên máy chủ. KHÔNG đặt khoá bí mật (sb_secret_ / service_role)
 * ở đây; khoá bí mật chỉ nằm trên máy sửa ảnh.
 *
 * Chưa đặt thì app ẩn phần tài khoản và nút Làm rõ ảnh (AI), mọi thứ khác chạy như cũ.
 * (Phải viết đúng dạng process.env.EXPO_PUBLIC_... thì Expo mới điền giá trị lúc dựng.)
 */
export const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
export const SUPABASE_KEY = (process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '').trim();

/** Địa chỉ dự án hợp lệ: https, hoặc http trên máy đang thử (localhost). */
export function urlHopLe(u: string): boolean {
  return /^https:\/\/[^\s/]+/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u);
}

/** Đã cấu hình Supabase chưa (chưa thì ẩn tài khoản và Làm rõ ảnh). */
export const coTaiKhoan = (): boolean => urlHopLe(SUPABASE_URL) && SUPABASE_KEY.length > 0;
