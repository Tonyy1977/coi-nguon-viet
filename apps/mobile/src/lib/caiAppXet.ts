/**
 * Bản web: xét máy và trình duyệt để biết cách thêm Cội Nguồn Việt vào màn hình chính (cài như app). Hàm thuần, thử được.
 *
 * - 'da-cai': đang mở từ icon ngoài màn hình chính: không hiện gì
 * - 'nut': trình duyệt có sẵn hộp cài (Chrome, Edge, Samsung Internet trên Android): nút "Cài app" bật hộp đó
 * - 'ios': iPhone / iPad: hướng dẫn Chia sẻ → Thêm vào MH chính
 * - 'android': Android chưa có hộp cài (Firefox, hoặc Chrome chưa sẵn sàng): hướng dẫn menu ⋮
 * - 'trong-app': đang mở trong Zalo, Messenger, Facebook...: các app này không cho thêm vào màn hình chính, phải mở bằng
 *   Safari / Chrome trước
 * - 'khong': máy tính: không hiện (cài như app là để người xem dùng trên điện thoại)
 */
export type LoaiCai = 'da-cai' | 'nut' | 'ios' | 'android' | 'trong-app' | 'khong';

export interface XetCai {
  loai: LoaiCai;
  he: 'ios' | 'android' | 'khac';
  /** iPhone: Safari hay trình duyệt khác (Chrome, Firefox, Edge trên iPhone để nút Chia sẻ ở chỗ khác) */
  safari: boolean;
  /** tên app đang mở trang khi loai = 'trong-app' */
  app?: string;
}

/** Trình duyệt nằm trong app khác: nhận theo chuỗi nhận dạng (user agent). Messenger xét trước Facebook. */
const TRONG_APP: [RegExp, string][] = [
  [/Zalo/i, 'Zalo'],
  [/FB_IAB\/MESSENGER|FBAN\/Messenger|MessengerForiOS|MessengerLite|Orca-Android/i, 'Messenger'],
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, 'Facebook'],
  [/Instagram/i, 'Instagram'],
  [/musical_ly|TikTok|BytedanceWebview/i, 'TikTok'],
  [/\bLine\//i, 'Line'],
  [/MicroMessenger/i, 'WeChat'],
  [/Viber/i, 'Viber'],
  [/Telegram/i, 'Telegram'],
  [/Snapchat/i, 'Snapchat'],
  [/LinkedInApp/i, 'LinkedIn'],
];

export function xetCaiApp(o: {
  ua: string;
  /** đang mở từ màn hình chính (display-mode: standalone, hoặc navigator.standalone trên iPhone) */
  standalone: boolean;
  /** trình duyệt đã đưa hộp cài (sự kiện beforeinstallprompt) */
  coHopCai: boolean;
  /** navigator.maxTouchPoints, navigator.platform: iPad đời mới tự nhận là máy Mac */
  cham?: number;
  nenTang?: string;
}): XetCai {
  const { ua } = o;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (o.nenTang === 'MacIntel' && (o.cham ?? 0) > 1);
  const android = !ios && /Android/i.test(ua);
  const he = ios ? 'ios' : android ? 'android' : 'khac';
  // Safari thật (cả Safari trong app khác dùng SFSafariViewController) có chữ "Safari/"; trình duyệt khác trên iPhone có tên riêng
  const safari = ios && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|YaBrowser|DuckDuckGo/i.test(ua);
  if (o.standalone) return { loai: 'da-cai', he, safari };
  if (he === 'khac') return { loai: 'khong', he, safari };
  const app =
    TRONG_APP.find(([re]) => re.test(ua))?.[1] ??
    // khung web trong app lạ: iPhone thì thiếu chữ "Safari/", Android thì có dấu "; wv)"
    ((ios && !/Safari\//.test(ua)) || (android && /; wv\)/.test(ua)) ? 'ứng dụng này' : undefined);
  if (app) return { loai: 'trong-app', he, safari: false, app };
  if (o.coHopCai) return { loai: 'nut', he, safari };
  return { loai: ios ? 'ios' : 'android', he, safari };
}
