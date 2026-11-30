import { RefObject, useEffect, useState } from 'react';
import { Keyboard, KeyboardEvent, KeyboardMetrics, LayoutAnimation, Platform, type ViewInstance } from 'react-native';
import { phanBiChe } from '@/lib/banPhim';

/** Kéo cuộn thì cất bàn phím (iOS, Android: chỉ khi chính người dùng kéo). Bản web: 'none' (banPhim.web.ts). */
export const KEO_CAT_BAN_PHIM = 'on-drag' as const;

/**
 * Bàn phím ảo đang che mất bao nhiêu điểm ở đáy khung `ref` (thường là cả màn); màn cộng chừng đó vào lề dưới của nó để
 * nội dung, nút Lưu nằm trên bàn phím. Cách làm như KeyboardAvoidingView của React Native (đo khung trong cửa sổ, so với
 * mép trên bàn phím; iOS chạy cùng nhịp bàn phím) nhưng chỉ trả về con số: KeyboardAvoidingView kiểu 'padding' đè mất lề dưới
 * sẵn có của màn (chỗ thanh home). App Expo vẽ tràn viền trên Android nên cửa sổ không tự co lại khi bàn phím mở, Android
 * cũng phải tự né như iOS (docs.expo.dev/guides/keyboard-handling). Bản web: banPhim.web.ts.
 */
export function useBanPhimChe(ref: RefObject<ViewInstance | null>, bat: boolean): number {
  const [che, setChe] = useState(0);
  useEffect(() => {
    if (!bat) return;
    let conDung = true;
    let cu = 0;
    const dat = (v: number, e?: KeyboardEvent) => {
      if (!conDung || v === cu) return;
      cu = v;
      if (e && e.duration && e.easing) {
        const d = Math.max(10, e.duration);
        LayoutAnimation.configureNext({ duration: d, update: { duration: d, type: LayoutAnimation.Types[e.easing] ?? 'keyboard' } });
      }
      setChe(v);
    };
    const doLai = (k: KeyboardMetrics, e?: KeyboardEvent) => {
      const node = ref.current;
      if (!node) return;
      node.measureInWindow((_x, y, _w, h) => dat(phanBiChe(y + h, k.screenY), e));
    };
    const ios = Platform.OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => doLai(e.endCoordinates, e)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => dat(0, e)),
    ];
    // mở màn lúc bàn phím đang mở sẵn (vd. vừa gõ ở màn trước): đo luôn, không chờ lần mở sau
    const k = Keyboard.isVisible() ? Keyboard.metrics() : undefined;
    if (k) doLai(k);
    return () => {
      conDung = false;
      subs.forEach((s) => s.remove());
    };
  }, [bat, ref]);
  return bat ? che : 0;
}
