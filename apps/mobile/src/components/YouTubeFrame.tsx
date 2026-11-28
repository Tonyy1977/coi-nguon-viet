import { WebView } from 'react-native-webview';

/** Khung phát YouTube trong Phật đường. Trên điện thoại dùng WebView; bản web dùng YouTubeFrame.web.tsx (iframe). */
export function YouTubeFrame({ uri, bg }: { uri: string; bg: string }) {
  return (
    <WebView
      source={{ uri }}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo
      style={{ backgroundColor: bg }}
    />
  );
}
