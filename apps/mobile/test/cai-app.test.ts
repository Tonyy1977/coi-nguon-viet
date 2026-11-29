import { describe, expect, it } from 'vitest';
import { xetCaiApp } from '../src/lib/caiAppXet';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.156 Mobile/15E148 Safari/604.1',
  iphoneZalo:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/25.07.01 ZaloTheme/light ZaloLanguage/vn',
  iphoneMessenger:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/512.0.0.42.104;FBBV/123;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBCR/;FBID/phone;FBLC/vi_VN;FBOP/5]',
  iphoneLaWebView: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  ipadDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
  androidZalo:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 Zalo android/12345 ZaloTheme/light',
  androidFacebook:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.40.109;]',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
};
const xet = (ua: string, o: { standalone?: boolean; coHopCai?: boolean; cham?: number; nenTang?: string } = {}) =>
  xetCaiApp({ ua, standalone: false, coHopCai: false, ...o });

describe('thêm bản web vào màn hình chính', () => {
  it('iPhone Safari: hướng dẫn Chia sẻ → Thêm vào MH chính', () => {
    expect(xet(UA.iphoneSafari)).toEqual({ loai: 'ios', he: 'ios', safari: true });
  });

  it('Chrome trên iPhone: vẫn là iPhone nhưng không phải Safari (nút Chia sẻ ở thanh địa chỉ)', () => {
    expect(xet(UA.iphoneChrome)).toEqual({ loai: 'ios', he: 'ios', safari: false });
  });

  it('mở trong Zalo, Messenger, khung web lạ: phải mở bằng Safari / Chrome trước', () => {
    expect(xet(UA.iphoneZalo)).toMatchObject({ loai: 'trong-app', he: 'ios', app: 'Zalo' });
    expect(xet(UA.iphoneMessenger)).toMatchObject({ loai: 'trong-app', app: 'Messenger' });
    expect(xet(UA.iphoneLaWebView)).toMatchObject({ loai: 'trong-app', app: 'ứng dụng này' });
    expect(xet(UA.androidZalo)).toMatchObject({ loai: 'trong-app', he: 'android', app: 'Zalo' });
    expect(xet(UA.androidFacebook)).toMatchObject({ loai: 'trong-app', app: 'Facebook' });
  });

  it('Android Chrome: có hộp cài thì nút Cài app, chưa có thì hướng dẫn menu ⋮', () => {
    expect(xet(UA.androidChrome, { coHopCai: true }).loai).toBe('nut');
    expect(xet(UA.androidChrome).loai).toBe('android');
  });

  it('iPad đời mới tự nhận là máy Mac: vẫn nhận ra là iPad nhờ màn hình cảm ứng', () => {
    expect(xet(UA.ipadDesktop, { nenTang: 'MacIntel', cham: 5 })).toMatchObject({ loai: 'ios', safari: true });
  });

  it('đã mở từ màn hình chính, hoặc trên máy tính: không hiện gì', () => {
    expect(xet(UA.iphoneSafari, { standalone: true }).loai).toBe('da-cai');
    expect(xet(UA.androidChrome, { standalone: true, coHopCai: true }).loai).toBe('da-cai');
    expect(xet(UA.macChrome, { coHopCai: true }).loai).toBe('khong');
    expect(xet(UA.ipadDesktop, { nenTang: 'MacIntel', cham: 0 }).loai).toBe('khong');
  });
});
