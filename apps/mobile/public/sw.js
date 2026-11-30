/* Service worker của Cội Nguồn Việt (bản web). Chỉ để nhận nhắc nhở (web push) từ máy chủ nhắc và hiện thông báo;
   không lưu trang để chạy khi không có mạng (mở trang vẫn cần mạng, nên bản mới luôn tới ngay). */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (_) {
    d = { body: e.data ? e.data.text() : '' };
  }
  // iPhone bắt buộc mỗi lần nhận đều phải hiện thông báo
  e.waitUntil(
    self.registration.showNotification(d.title || 'Cội Nguồn Việt', {
      body: d.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      lang: 'vi',
      tag: d.tag || undefined,
      data: { url: d.url || '/' },
    }),
  );
});

// Bấm vào thông báo: mở lại app (đang mở sẵn thì đưa lên trước). Thông báo có đường dẫn (vd. nhắc tụng kinh →
// "/phong-tung?id=an-lac") thì mở đúng màn đó: trang đang mở sẵn nhận { loai: 'mo-trang', url } (src/lib/moTuThongBao.web.ts),
// chưa mở thì mở thẳng đường dẫn. Chỉ nhận đường dẫn trong app.
const DUONG_DAN = /^\/(?![/\\])[\w\-./?=&%]*$/;
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const d = e.notification.data && e.notification.data.url;
  const path = typeof d === 'string' && d.length <= 200 && DUONG_DAN.test(d) ? d : '/';
  const url = new URL(path, self.location.origin).href;
  e.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) {
        if (w.url.startsWith(self.location.origin) && 'focus' in w) {
          if (path !== '/') w.postMessage({ loai: 'mo-trang', url: path });
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
