import { createElement } from 'react';

/** Khung phát YouTube cho bản web: WebView của React Native không chạy trên trình duyệt, nên dùng iframe. */
export function YouTubeFrame({ uri, bg }: { uri: string; bg: string }) {
  return createElement('iframe', {
    src: uri,
    title: 'Phát trực tiếp',
    allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
    allowFullScreen: true,
    style: { border: 0, width: '100%', height: '100%', display: 'block', backgroundColor: bg },
  });
}
