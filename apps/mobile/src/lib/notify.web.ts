import { lichNhac, traiHangNgay } from './nhac';
import type { AppState } from './store';

/**
 * Nhắc nhở cho bản web (web push). App trên điện thoại tự nhắc ngay trên máy; trình duyệt thì không hẹn giờ được khi
 * đã đóng trang, nên lịch nhắc được gửi lên máy chủ nhắc chạy cùng trang web (web-host/nhac), tới giờ máy chủ gửi
 * thông báo về máy. iPhone cần iOS 16.4 trở lên và phải mở từ icon ngoài màn hình chính.
 */
const API = '/api/nhac';
/** Nhắc hằng ngày (tụng kinh tối) gửi trước cho ngần này ngày; mở app là gửi lại lịch mới. */
const NGAY_HANG_NGAY = 60;

function hoTro(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
const laIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const moTuIcon = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches;

/** Câu dặn thêm dưới phần nhắc nhở khi máy này chưa nhận được nhắc. */
export function ghiChuNhac(): string | null {
  if (typeof window === 'undefined' || hoTro()) return null;
  if (laIPhone() && !moTuIcon()) {
    return 'Trên iPhone: thêm Cội Nguồn Việt vào màn hình chính rồi mở từ icon đó thì mới nhận được nhắc (cần iOS 16.4 trở lên).';
  }
  return 'Trình duyệt này chưa nhận được nhắc. Bạn mở bằng Safari hoặc Chrome rồi thêm vào màn hình chính.';
}

/** Quyền thông báo trên máy này (xem notify.ts). iPhone mở trong Safari, trình duyệt không có web push: 'khong-ho-tro'. */
export type TrangThaiNhac = 'chua' | 'granted' | 'denied' | 'khong-ho-tro';
export function trangThaiNhac(): Promise<TrangThaiNhac> {
  if (!hoTro()) return Promise.resolve('khong-ho-tro');
  const p = Notification.permission;
  return Promise.resolve(p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'chua');
}

export function askPermission(): Promise<boolean> {
  if (!hoTro()) return Promise.resolve(false);
  if (Notification.permission === 'granted') return Promise.resolve(true);
  // gọi ngay trong lúc bấm nút, không chờ gì trước đó: Safari chỉ hỏi quyền khi do người dùng bấm
  return Notification.requestPermission().then(
    (p) => p === 'granted',
    () => false,
  );
}

function khoaTuChuoi(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function cungKhoa(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

/** Đăng ký nhận thông báo với trình duyệt (dùng lại đăng ký cũ nếu còn hợp khoá của máy chủ). */
async function dangKy(): Promise<PushSubscription> {
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const r = await fetch(`${API}/khoa`);
  if (!r.ok) throw new Error('Máy chủ nhắc chưa chạy');
  const key = khoaTuChuoi(((await r.json()) as { key: string }).key);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !cungKhoa(sub.options.applicationServerKey, key)) {
    await sub.unsubscribe(); // máy chủ đã đổi khoá: đăng ký lại
    sub = null;
  }
  return sub ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function guiLich(state: AppState): Promise<number> {
  if (!hoTro() || Notification.permission !== 'granted') return 0;
  const sub = await dangKy();
  const now = new Date();
  const { mot, hangNgay } = lichNhac(state, now);
  const all = [...mot, ...traiHangNgay(hangNgay, now, NGAY_HANG_NGAY)].sort((a, b) => a.when.getTime() - b.when.getTime());
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sub: sub.toJSON(), nhac: all.map((n) => ({ at: n.when.getTime(), title: n.title, body: n.body, ...(n.url ? { url: n.url } : null) })) }),
  });
  if (!res.ok) throw new Error('Máy chủ nhắc không nhận lịch');
  return all.length;
}

// Gửi lần lượt, lần sau chờ lần trước xong: lịch gửi sau cùng luôn là lịch mới nhất.
let dangGui: Promise<unknown> = Promise.resolve();

/** Gửi lại toàn bộ lịch nhắc lên máy chủ theo cài đặt hiện tại (như app đặt lại nhắc trên máy). */
export function rescheduleAll(state: AppState): Promise<number> {
  const p = dangGui.then(
    () => guiLich(state),
    () => guiLich(state),
  );
  dangGui = p.catch(() => 0);
  return p;
}

/**
 * Địa chỉ nhận thông báo của máy này (đã cho phép, đã đăng ký với máy chủ nhắc khi gửi lịch), để máy sửa ảnh báo "ảnh đã
 * làm rõ xong" qua máy chủ nhắc. Chưa cho phép / trình duyệt không hỗ trợ thì null.
 */
export async function diaChiNhanThongBao(): Promise<string | null> {
  if (!hoTro() || Notification.permission !== 'granted') return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    return sub?.endpoint ?? null;
  } catch {
    return null;
  }
}

/** Xóa tài khoản: máy chủ xóa lịch nhắc của máy này, và thôi nhận thông báo. */
export async function xoaHetNhac(): Promise<void> {
  if (!hoTro()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch(`${API}/huy`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe().catch(() => false);
}
