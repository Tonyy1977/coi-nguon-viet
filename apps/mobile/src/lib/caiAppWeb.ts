/**
 * Bản web: nối xetCaiApp với trình duyệt. Chỉ CaiApp.web.tsx dùng file này nên app trên điện thoại không gói nó vào.
 * Hộp cài của Chrome (sự kiện beforeinstallprompt) tới trước khi app chạy, nên public/index.html bắt sẵn và giữ ở
 * window.__cnvCaiApp, rồi báo bằng sự kiện 'cnv-cai-app'.
 */
import { useSyncExternalStore } from 'react';
import { XetCai, xetCaiApp } from './caiAppXet';

interface HopCai extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __cnvCaiApp?: HopCai | null;
    /** vừa cài xong trong lần mở này (sự kiện appinstalled) */
    __cnvDaCai?: boolean;
  }
  interface Navigator {
    /** iPhone: true khi mở từ icon ngoài màn hình chính */
    standalone?: boolean;
  }
}

const SU_KIEN = 'cnv-cai-app';
const KHONG: XetCai = { loai: 'khong', he: 'khac', safari: false };

function dangMoNhuApp(): boolean {
  return (
    navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: fullscreen)').matches === true
  );
}

function subscribe(cb: () => void) {
  window.addEventListener(SU_KIEN, cb);
  const mq = window.matchMedia?.('(display-mode: standalone)');
  mq?.addEventListener?.('change', cb);
  return () => {
    window.removeEventListener(SU_KIEN, cb);
    mq?.removeEventListener?.('change', cb);
  };
}

let truoc: { khoa: string; xet: XetCai } | null = null;
function getSnapshot(): XetCai {
  const xet = xetCaiApp({
    ua: navigator.userAgent,
    standalone: dangMoNhuApp() || window.__cnvDaCai === true,
    coHopCai: !!window.__cnvCaiApp,
    cham: navigator.maxTouchPoints,
    nenTang: navigator.platform,
  });
  const khoa = JSON.stringify(xet);
  if (truoc && truoc.khoa === khoa) return truoc.xet; // giữ nguyên đối tượng cũ để React không vẽ lại vô ích
  truoc = { khoa, xet };
  return xet;
}

/** Cách thêm vào màn hình chính trên máy này; tự cập nhật khi Chrome đưa hộp cài, hoặc khi đã cài xong. */
export function useCaiApp(): XetCai {
  return useSyncExternalStore(subscribe, getSnapshot, () => KHONG);
}

/** Bật hộp cài của trình duyệt. Trả về true nếu người xem bấm Cài. */
export async function moHopCai(): Promise<boolean> {
  const e = window.__cnvCaiApp;
  if (!e) return false;
  window.__cnvCaiApp = null; // hộp cài chỉ dùng được một lần
  await e.prompt();
  const { outcome } = await e.userChoice;
  window.dispatchEvent(new Event(SU_KIEN));
  return outcome === 'accepted';
}

/** Link gốc của bản web (mở trong Safari / Chrome rồi thêm vào màn hình chính). */
export function linkGoc(): string {
  return `${window.location.origin}/`;
}

/** Chép link gốc. Khung web trong Zalo / Messenger có khi chặn clipboard: thử thêm cách cũ. */
export async function chepLink(): Promise<boolean> {
  const url = linkGoc();
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    // thử cách cũ bên dưới
  }
  try {
    const t = document.createElement('textarea');
    t.value = url;
    t.setAttribute('readonly', '');
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(t);
    return ok;
  } catch {
    return false;
  }
}

/** Android: mở trang bằng Chrome từ khung web trong app khác (Zalo, Messenger...). */
export function moBangChrome() {
  const u = new URL(linkGoc());
  window.location.href = `intent://${u.host}${u.pathname}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;end`;
}

const KHOA_AN = 'coi-nguon-viet/cai-app-an';
/** Thanh "Thêm vào màn hình chính" ở trang chủ: bấm ✕ thì ẩn 3 ngày (mục trong Tôi vẫn còn). */
export function thanhDangAn(): boolean {
  try {
    return Number(window.localStorage.getItem(KHOA_AN) ?? 0) > Date.now();
  } catch {
    return false;
  }
}
export function anThanh() {
  try {
    window.localStorage.setItem(KHOA_AN, String(Date.now() + 3 * 24 * 3600 * 1000));
  } catch {
    // trình duyệt chặn lưu (chế độ riêng tư): chỉ ẩn trong lần mở này
  }
}
