import { router } from 'expo-router';
import { useEffect } from 'react';
import { laDuongDanTrongApp } from './duongDan';

/**
 * Bản web: bấm vào thông báo (web push) mà trang app đang mở sẵn thì public/sw.js gửi { loai: 'mo-trang', url } sang trang để mở
 * đúng màn (vd. nhắc tụng kinh → Phật đường của chùa), khỏi tải lại trang. Trang chưa mở thì sw.js mở thẳng đường dẫn đó.
 */
export function useMoTuThongBao() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const nghe = (e: MessageEvent) => {
      const d = e.data as { loai?: string; url?: unknown } | null;
      if (d?.loai === 'mo-trang' && laDuongDanTrongApp(d.url) && d.url !== '/') router.push(d.url as Parameters<typeof router.push>[0]);
    };
    navigator.serviceWorker.addEventListener('message', nghe);
    return () => navigator.serviceWorker.removeEventListener('message', nghe);
  }, []);
}
