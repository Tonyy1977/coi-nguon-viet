import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { laDuongDanTrongApp } from './duongDan';

/**
 * Bấm vào thông báo có kèm đường dẫn (data.url) thì mở đúng màn đó, vd. nhắc tụng kinh → Phật đường của chùa. Cả lúc app đang
 * chạy lẫn lúc app được mở bằng chính thông báo đó (theo mẫu "Handle push notifications with navigation" của expo-notifications
 * SDK 58). Bản web: moTuThongBao.web.ts.
 */
export function useMoTuThongBao() {
  useEffect(() => {
    function mo(n: Notifications.Notification) {
      const url = n.request.content.data?.url;
      if (laDuongDanTrongApp(url)) router.push(url as Parameters<typeof router.push>[0]);
      Notifications.clearLastNotificationResponse();
    }
    const last = Notifications.getLastNotificationResponse();
    if (last?.notification) mo(last.notification);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => mo(r.notification));
    return () => sub.remove();
  }, []);
}
