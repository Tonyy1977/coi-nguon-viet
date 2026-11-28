import { useEffect, useState } from 'react';
import { Alert, type AlertButton, type AlertOptions, Modal, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { type NutHopThoai, xepNut } from '@/lib/hopThoai';

type HopThoai = { title: string; message?: string; buttons?: AlertButton[]; options?: AlertOptions };

// Các hộp thoại đang chờ hiện: hộp đầu đang hiện, hộp gọi sau (vd. bấm Báo cáo xong hiện "Đã gửi báo cáo") hiện tiếp sau.
let queue: HopThoai[] = [];
const listeners = new Set<() => void>();
const bao = () => listeners.forEach((f) => f());
/** Bỏ hộp thoại đang hiện (đầu hàng chờ) rồi báo chỗ hiện vẽ lại. */
function dongHopDau() {
  queue = queue.slice(1);
  bao();
}

// react-native-web để Alert.alert trống (gọi vào không hiện gì: không xóa được giỗ, ảnh thờ...). Bản web gắn lại để hiện
// hộp thoại giống trên iPhone; mọi chỗ trong app vẫn gọi Alert.alert như cũ.
(Alert as { alert: typeof Alert.alert }).alert = (title, message, buttons, options) => {
  queue = [...queue, { title: String(title ?? ''), message: message ?? undefined, buttons, options }];
  bao();
};

const LINE = '#C6C6C8';

/** Hiện hộp thoại của Alert.alert cho bản web, gắn một lần ở gốc app (_layout). */
export function AlertHost() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const f = () => setTick((t) => t + 1);
    listeners.add(f);
    f(); // có hộp thoại gọi trước lúc gắn thì hiện luôn
    return () => {
      listeners.delete(f);
    };
  }, []);
  const cur = queue[0];
  if (!cur) return null;
  const { ngang, nut } = xepNut(cur.buttons);
  const close = (b?: NutHopThoai) => {
    dongHopDau();
    // như app: hộp thoại đóng rồi mới chạy việc của nút (việc đó có thể mở hộp thoại khác)
    const f = (b as { onPress?: unknown } | undefined)?.onPress;
    if (typeof f === 'function') setTimeout(() => f(), 0);
  };
  const huy = nut.find((b) => b.style === 'cancel');
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      // phím Esc: như bấm Hủy (nếu có)
      onRequestClose={() => {
        if (huy) close(huy);
        else if (cur.options?.cancelable) {
          close();
          cur.options.onDismiss?.();
        }
      }}
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View accessibilityRole="alert" style={{ width: 280, maxWidth: '100%', borderRadius: 14, backgroundColor: 'rgba(249,249,249,0.98)', overflow: 'hidden' }}>
          <View style={{ paddingTop: 19, paddingBottom: 17, paddingHorizontal: 16, alignItems: 'center' }}>
            <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '600', color: '#000', textAlign: 'center' }}>{cur.title}</Text>
            {!!cur.message && <Text style={{ fontSize: 13, lineHeight: 18, color: '#000', textAlign: 'center', marginTop: 3 }}>{cur.message}</Text>}
          </View>
          <View style={{ flexDirection: ngang ? 'row' : 'column', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE }}>
            {nut.map((b, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                onPress={() => close(b)}
                style={({ pressed }) => ({
                  flex: ngang ? 1 : undefined,
                  minHeight: 44,
                  paddingHorizontal: 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: pressed ? '#E5E5EA' : 'transparent',
                  borderLeftWidth: ngang && i > 0 ? StyleSheet.hairlineWidth : 0,
                  borderTopWidth: !ngang && i > 0 ? StyleSheet.hairlineWidth : 0,
                  borderColor: LINE,
                })}
              >
                <Text style={{ fontSize: 17, color: b.style === 'destructive' ? '#FF3B30' : '#007AFF', fontWeight: b.style === 'cancel' ? '600' : '400' }}>
                  {b.text ?? 'OK'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
