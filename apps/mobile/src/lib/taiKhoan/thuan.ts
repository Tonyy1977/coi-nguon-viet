/**
 * Phần thuần (không đụng mạng, máy) của tài khoản: đọc mã trả về khi đăng nhập, kiểm tra email / mã, câu báo lỗi,
 * hồ sơ đưa lên máy chủ. Thử được bằng vitest.
 */
import { gioiTinhCua, type GioiTinh, type NhomTuoi } from '../hoSo';
import type { XungHo } from '../theme';
import type { TonGiao } from '../tonGiao';

/** Tham số trong địa chỉ trả về (cả phần ?... lẫn #...), vd coinguon://dang-nhap?code=abc hay .../#access_token=... */
export function thamSoTuUrl(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const lay = (s: string) => {
    for (const cap of s.split('&')) {
      if (!cap) continue;
      const i = cap.indexOf('=');
      const k = decodeURIComponent((i < 0 ? cap : cap.slice(0, i)).replace(/\+/g, ' '));
      const v = i < 0 ? '' : decodeURIComponent(cap.slice(i + 1).replace(/\+/g, ' '));
      if (k) out[k] = v;
    }
  };
  const hoi = url.indexOf('?');
  const thang = url.indexOf('#');
  if (hoi >= 0) lay(url.slice(hoi + 1, thang > hoi ? thang : undefined));
  if (thang >= 0) lay(url.slice(thang + 1));
  return out;
}

export const emailHopLe = (e: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim()) && e.trim().length <= 254;

/** Mã gửi qua email: 6 số (Supabase cho đặt 6–10 số). Bỏ khoảng trắng người dùng gõ / dán vào. */
export const chuanMa = (m: string): string => m.replace(/\s+/g, '');
export const maHopLe = (m: string): boolean => /^\d{6,10}$/.test(chuanMa(m));

/** Cách đăng nhập đang bật trên Supabase (Authentication > Sign In / Providers). */
export interface CachDangNhap {
  apple: boolean;
  google: boolean;
  email: boolean;
}
export const MOI_CACH: CachDangNhap = { apple: true, google: true, email: true };

/**
 * Đọc trả lời của GET /auth/v1/settings ({ external: { apple: true, google: false, email: true, ... } }). Dạng lạ (máy chủ
 * khác, lỗi giữa đường) thì coi như bật hết: bấm vào cách chưa bật cũng chỉ báo lỗi dễ hiểu, không chặn người dùng.
 */
export function cachTuCaiDat(json: unknown): CachDangNhap {
  const ngoai = (json as { external?: unknown } | null)?.external;
  if (!ngoai || typeof ngoai !== 'object') return MOI_CACH;
  const e = ngoai as Record<string, unknown>;
  const bat = (k: keyof CachDangNhap) => (typeof e[k] === 'boolean' ? (e[k] as boolean) : true);
  return { apple: bat('apple'), google: bat('google'), email: bat('email') };
}

/** Câu báo lỗi đăng nhập dễ hiểu (lỗi của Supabase Auth hoặc lỗi mạng). */
export function loiDangNhap(e: unknown): string {
  const err = (e ?? {}) as { code?: string; message?: string; status?: number; name?: string };
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || err.status === 429 || msg.includes('rate limit')) {
    return 'Gửi quá nhiều lần. Bạn chờ một lát rồi thử lại.';
  }
  if (code === 'otp_expired' || msg.includes('token has expired') || msg.includes('invalid otp') || msg.includes('otp')) {
    return 'Mã không đúng hoặc đã hết hạn. Bạn bấm "Gửi lại mã".';
  }
  if (code === 'email_address_invalid' || msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Email chưa đúng. Bạn xem lại giúp.';
  }
  if (msg.includes('provider is not enabled') || code === 'provider_disabled') {
    return 'Cách đăng nhập này chưa được bật. Bạn dùng cách khác.';
  }
  if (msg.includes('signups not allowed') || code === 'signup_disabled') {
    return 'Hiện chưa nhận tạo hồ sơ mới.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network request failed') || msg.includes('load failed') || err.name === 'AuthRetryableFetchError') {
    return 'Không kết nối được. Bạn kiểm tra mạng rồi thử lại.';
  }
  return 'Chưa đăng nhập được. Bạn thử lại sau.';
}

/** Hồ sơ trên máy chủ (bảng profiles) lấy từ những gì người dùng đã nhập trên máy: không bắt gõ lại. */
export interface HoSoMayChu {
  display_name: string | null;
  gioi_tinh: GioiTinh | null;
  nhom_tuoi: NhomTuoi | null;
  xung_ho: XungHo | null;
  phap_danh: string | null;
  ten_thanh: string | null;
  ton_giao: TonGiao;
  da_chon_dao: boolean;
}

interface HoSoTrenMay {
  profile: { ten: string; xungHo: XungHo | null; gioiTinh?: GioiTinh; nhomTuoi?: NhomTuoi; phapDanh?: string; tenThanh?: string };
  tonGiao: TonGiao;
  daChonDao?: boolean;
}

/** Chuỗi 1–30 ký tự (bỏ khoảng trắng hai đầu) như ràng buộc trên máy chủ; dài hơn / trống thì không gửi. */
const ngan = (v: string | undefined): string | null => {
  const t = (v ?? '').trim();
  return t.length >= 1 && t.length <= 30 ? t : null;
};

export function hoSoLenMay(s: HoSoTrenMay): HoSoMayChu {
  const p = s.profile;
  return {
    display_name: ngan(p.ten),
    gioi_tinh: p.gioiTinh ?? gioiTinhCua(p.xungHo) ?? null,
    nhom_tuoi: p.nhomTuoi ?? null,
    xung_ho: p.xungHo ?? null,
    phap_danh: ngan(p.phapDanh),
    ten_thanh: ngan(p.tenThanh),
    ton_giao: s.tonGiao,
    da_chon_dao: !!s.daChonDao,
  };
}

/** Người đang đăng nhập, để hiện ở mục Tôi: "email (Google)", Apple ẩn email thì ghi rõ. */
export function moTaNguoi(u: { email?: string | null; app_metadata?: { provider?: string } } | null): string {
  if (!u) return '';
  const ncc = u.app_metadata?.provider;
  const ten = ncc === 'apple' ? 'Apple' : ncc === 'google' ? 'Google' : ncc === 'email' ? 'email' : '';
  const email = (u.email ?? '').trim();
  if (email.endsWith('@privaterelay.appleid.com')) return 'Apple (ẩn email)';
  if (!email) return ten || 'Đã đăng nhập';
  return ten && ten !== 'email' ? `${email} (${ten})` : email;
}
