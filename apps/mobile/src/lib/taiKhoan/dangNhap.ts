import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { SUPABASE_KEY, SUPABASE_URL } from './cauHinh';
import { sb } from './client';
import { cachTuCaiDat, chuanMa, MOI_CACH, thamSoTuUrl, type CachDangNhap } from './thuan';

export type NhaCungCap = 'apple' | 'google';

/** Màn nhận mã trả về sau khi đăng nhập bằng Apple / Google (src/app/dang-nhap.tsx). */
export const DUONG_DANG_NHAP = '/dang-nhap';
/** Bản web rời trang sang Apple / Google: nhớ trang để quay về sau khi đăng nhập xong. */
const KHOA_VE = 'coi-nguon-viet/dang-nhap/ve';

function boNho(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Trang quay về sau đăng nhập (bản web), chỉ nhận đường dẫn trong app. Đọc xong là xoá. */
export function layTrangVe(): string | null {
  const s = boNho();
  if (!s) return null;
  try {
    const v = s.getItem(KHOA_VE);
    s.removeItem(KHOA_VE);
    return v && /^\/(?![/\\])/.test(v) ? v : null;
  } catch {
    return null;
  }
}

let cachDaDoc: CachDangNhap | null = null;

/**
 * Cách đăng nhập nào đang bật trên dự án Supabase (vd. chưa làm xong Apple thì chưa bật): chỉ hiện nút của cách đã bật, khỏi
 * bấm vào rồi gặp trang lỗi. Bật thêm trên trang Supabase là app tự hiện, không phải dựng lại. Đọc một lần mỗi lần mở app;
 * không đọc được (mất mạng) thì hiện đủ và lần sau đọc lại.
 */
export async function cachDangNhap(): Promise<CachDangNhap> {
  if (cachDaDoc) return cachDaDoc;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    if (!r.ok) return MOI_CACH;
    cachDaDoc = cachTuCaiDat(await r.json());
    return cachDaDoc;
  } catch {
    return MOI_CACH;
  }
}

function canSb() {
  const s = sb();
  if (!s) throw new Error('chua_cau_hinh');
  return s;
}

/**
 * Đăng nhập bằng Apple / Google.
 * - Bản web: rời trang sang Apple / Google rồi quay về /dang-nhap (trả 'roi-trang'); `veTrang` là trang mở lại sau đó.
 * - Bản điện thoại: mở trình duyệt đăng nhập ngay trong app (iOS: ASWebAuthenticationSession), xong thì quay lại đúng chỗ
 *   (trả 'xong'); người dùng đóng giữa chừng thì 'huy'.
 */
export async function dangNhapOAuth(ncc: NhaCungCap, veTrang: string): Promise<'xong' | 'roi-trang' | 'huy'> {
  const s = canSb();
  if (Platform.OS === 'web') {
    try {
      boNho()?.setItem(KHOA_VE, veTrang);
    } catch {
      // không nhớ được thì về trang chủ
    }
    const { error } = await s.auth.signInWithOAuth({
      provider: ncc,
      options: { redirectTo: `${window.location.origin}${DUONG_DANG_NHAP}` },
    });
    if (error) throw error;
    return 'roi-trang';
  }
  const redirectTo = Linking.createURL('dang-nhap');
  const { data, error } = await s.auth.signInWithOAuth({ provider: ncc, options: { redirectTo, skipBrowserRedirect: true } });
  if (error) throw error;
  if (!data?.url) throw new Error('khong_mo_duoc');
  const r = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (r.type !== 'success') return 'huy';
  await taoPhienTuUrl(r.url);
  return 'xong';
}

/**
 * Tạo phiên từ địa chỉ trả về: có `code` (PKCE) thì đổi lấy phiên; có access_token / refresh_token thì đặt thẳng.
 * Đã có phiên rồi (Android có lúc nhận địa chỉ hai lần) thì thôi, không báo lỗi.
 */
export async function taoPhienTuUrl(url: string): Promise<void> {
  const s = canSb();
  const p = thamSoTuUrl(url);
  if (p.error || p.error_description) throw new Error(p.error_description || p.error);
  if (p.code) {
    const { error } = await s.auth.exchangeCodeForSession(p.code);
    if (error) {
      const { data } = await s.auth.getSession();
      if (!data.session) throw error;
    }
    return;
  }
  if (p.access_token && p.refresh_token) {
    const { error } = await s.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
    if (error) throw error;
    return;
  }
  const { data } = await s.auth.getSession();
  if (!data.session) throw new Error('khong_co_ma');
}

/** Gửi mã 6 số qua email (chưa có hồ sơ thì tạo). Mã gõ ngay trong app: không phải bấm link mở trình duyệt khác. */
export async function guiMaEmail(email: string): Promise<void> {
  const { error } = await canSb().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function xacNhanMaEmail(email: string, ma: string): Promise<void> {
  const { error } = await canSb().auth.verifyOtp({ email: email.trim(), token: chuanMa(ma), type: 'email' });
  if (error) throw error;
}

export async function dangXuat(): Promise<void> {
  await sb()?.auth.signOut();
}

/**
 * Xoá tài khoản trên máy chủ (hàm xoa-tai-khoan: xoá ảnh trong kho tạm rồi xoá tài khoản; hồ sơ, lượt, việc xoá theo).
 * Lỗi thì ném ra để màn Tôi báo, không xoá dữ liệu trên máy khi tài khoản trên máy chủ còn.
 */
export async function xoaTaiKhoanMayChu(): Promise<void> {
  const s = canSb();
  const { data } = await s.auth.getSession();
  if (!data.session) return;
  const { error } = await s.functions.invoke('xoa-tai-khoan', { method: 'POST', body: {} });
  if (error) throw error;
  await s.auth.signOut({ scope: 'local' });
}
