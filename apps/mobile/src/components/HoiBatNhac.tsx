import { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { askPermission, ghiChuNhac, rescheduleAll, trangThaiNhac, type TrangThaiNhac } from '@/lib/notify';
import { useStore } from '@/lib/store';
import { coi, light } from '@/lib/theme';

/**
 * Hỏi bật nhắc đúng lúc: màn đầu không còn bước thông báo, nên khi đã có ngày giỗ đầu tiên (thêm ở Ngày giỗ hoặc thêm ảnh
 * thờ) thì hỏi một lần "Nhắc trước 1 tuần và sáng hôm đó nhé?". Lúc đó người dùng hiểu ngay vì sao app cần quyền này.
 * - Máy còn hỏi được: nút Bật nhắc gọi ngay hộp xin quyền của máy (Safari chỉ hỏi khi do người dùng bấm).
 * - Bản web chưa nhận được nhắc (iPhone mở trong Safari...): dặn cách nhận.
 * - Đã cho phép / đã từ chối từ trước: không hỏi.
 * Hỏi một lần (daHoiNhac); công tắc từng loại nhắc vẫn ở mục Tôi.
 */
export function HoiBatNhac() {
  const { state, patch } = useStore();
  const insets = useSafeAreaInsets();
  const [tt, setTt] = useState<TrangThaiNhac | null>(null);
  const can = state.onboarded && !state.daHoiNhac && state.gio.length + (state.suKien?.length ?? 0) > 0;
  const coGio = state.gio.length > 0;

  useEffect(() => {
    if (!can) return;
    let huy = false;
    trangThaiNhac()
      .then((s) => {
        if (huy) return;
        if (s === 'granted' || s === 'denied') patch({ daHoiNhac: true });
        else setTt(s);
      })
      .catch(() => {});
    return () => {
      huy = true;
    };
  }, [can, patch]);

  const dong = () => {
    setTt(null);
    patch({ daHoiNhac: true });
  };
  const bat = () => {
    // gọi xin quyền ngay trong lúc bấm, không chờ gì trước
    askPermission()
      .then((ok) => (ok ? rescheduleAll(state) : 0))
      .catch(() => 0);
    dong();
  };

  const hien = can && (tt === 'chua' || tt === 'khong-ho-tro');
  const dan = tt === 'khong-ho-tro' ? ghiChuNhac() : null;
  return (
    <Modal visible={hien} transparent animationType="fade" onRequestClose={dong}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,23,18,0.45)' }}>
        <View style={{ margin: 12, marginBottom: 12 + insets.bottom, padding: 18, borderRadius: 20, backgroundColor: coi.card, gap: 8 }}>
          <Text style={{ fontSize: 19, fontWeight: '700', color: coi.ink }}>{coGio ? 'Nhắc ngày giỗ' : 'Nhắc ngày quan trọng'}</Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: coi.soft }}>
            {dan ?? `App nhắc trước 1 tuần và sáng hôm ${coGio ? 'giỗ' : 'đó'}. Bật thông báo để không quên nhé?`}
          </Text>
          {dan ? (
            <Nut chu="Đã hiểu" chinh onPress={dong} />
          ) : (
            <View style={{ gap: 6, marginTop: 6 }}>
              <Nut chu="Bật nhắc" chinh onPress={bat} />
              <Nut chu="Để sau" onPress={dong} />
            </View>
          )}
          <Text style={{ fontSize: 12, color: light.soft, textAlign: 'center' }}>Bật, tắt từng loại nhắc trong mục Tôi.</Text>
        </View>
      </View>
    </Modal>
  );
}

function Nut({ chu, chinh, onPress }: { chu: string; chinh?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 50,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: chinh ? light.accent : 'transparent',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontSize: 16, fontWeight: chinh ? '700' : '600', color: chinh ? light.onAccent : light.soft }}>{chu}</Text>
    </Pressable>
  );
}
