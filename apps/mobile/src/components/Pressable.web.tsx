import { type ComponentRef, forwardRef, useRef } from 'react';
import { type GestureResponderEvent, type PressableProps, Pressable as RNPressable } from 'react-native';

export type { PressableProps };

/** Ngón tay xê dịch quá chừng này (điểm) thì coi là kéo, không phải chạm. */
const SLOP = 10;
/** Trong ngần này sau lần chạm vừa chạy thì bỏ "click" trình duyệt gửi theo (nếu có). */
const CLICK_GUARD_MS = 800;

const pageXY = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });
/** Loại sự kiện trình duyệt gốc (react-native-web có ghi kèm, kiểu của React Native thì không có). */
const domType = (e: GestureResponderEvent) => (e.nativeEvent as unknown as { type?: string }).type;

/**
 * Pressable cho bản web. react-native-web chỉ chạy onPress khi trình duyệt gửi "click". Safari trên iPhone giữ "click" lại
 * (coi lần chạm đầu là rê chuột) nếu ngay sau lúc chạm có hình mới hiện ra trên trang. Phật đường thì hình người đi đổi khung
 * liên tục, nên lần chạm nào cũng bị giữ, phải chạm 2 lần.
 * Ở đây: chạm bằng tay mà nhấc lên gần chỗ đặt xuống thì chạy onPress ngay lúc nhấc tay, rồi báo trình duyệt khỏi gửi "click"
 * (không chạy 2 lần, không bấm nhầm thứ vừa mở ra dưới ngón tay). Chuột, bàn phím, VoiceOver vẫn chạy theo "click" như cũ.
 */
export const Pressable = forwardRef<ComponentRef<typeof RNPressable>, PressableProps>(function Pressable(props, ref) {
  const { onPress, onPressIn, onPressOut, onLongPress, disabled } = props;
  const start = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false);
  const firedAt = useRef(0);
  return (
    <RNPressable
      ref={ref}
      {...props}
      onPressIn={(e) => {
        start.current = pageXY(e);
        longPressed.current = false;
        onPressIn?.(e);
      }}
      onLongPress={
        onLongPress
          ? (e) => {
              longPressed.current = true;
              onLongPress(e);
            }
          : undefined
      }
      onPressOut={(e) => {
        onPressOut?.(e);
        const s = start.current;
        start.current = null;
        // chỉ lúc nhấc tay khỏi màn hình; chuột, bàn phím, lúc bị cuộn trang thì để như cũ
        if (!onPress || disabled || longPressed.current || domType(e) !== 'touchend' || !s) return;
        const p = pageXY(e);
        if (Math.hypot(p.x - s.x, p.y - s.y) > SLOP) return;
        e.preventDefault(); // trình duyệt không gửi "click" theo sau nữa
        firedAt.current = Date.now();
        onPress(e);
      }}
      onPress={(e) => {
        if (Date.now() - firedAt.current < CLICK_GUARD_MS) return; // "click" theo sau lần chạm vừa chạy
        onPress?.(e);
      }}
    />
  );
});
