import { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import type { BanRieng } from '@/lib/banTho';
import { askPermission, ghiChuNhac, rescheduleAll, trangThaiNhac } from '@/lib/notify';
import { useStore } from '@/lib/store';
import { coi, light } from '@/lib/theme';

const NOI_DUNG: Record<BanRieng, { tieuDe: string; loi: string; khoa: 'thanTai' | 'ongTao' }> = {
  'than-tai': {
    tieuDe: 'Nhắc cúng Thần Tài',
    loi: 'App nhắc sáng mùng 2 và 16 âm lịch hàng tháng, và tối hôm trước vía Thần Tài (mùng 10 tháng Giêng). Bật nhắc nhé?',
    khoa: 'thanTai',
  },
  'ong-tao': {
    tieuDe: 'Nhắc cúng ông Táo',
    loi: 'App nhắc tối hôm trước ngày 23 tháng Chạp (cúng ông Công ông Táo). Bật nhắc nhé?',
    khoa: 'ongTao',
  },
};

/**
 * Lần đầu mở bàn Thần Tài / Ông Táo: hỏi một lần có muốn nhắc ngày cúng của bàn đó không (Khoa chốt 29/11/2026; không phải ai cũng
 * thờ nên nhắc mặc định tắt). Bật thì xin quyền thông báo ngay trong lúc bấm (Safari chỉ hỏi khi người dùng bấm). Hỏi rồi thì
 * thôi (hoiNhacBan); công tắc ở mục Tôi.
 */
export function HoiNhacBan({ ban, onDong }: { ban: BanRieng | null; onDong: () => void }) {
  const { state, patch } = useStore();
  const insets = useSafeAreaInsets();
  const [khongHoTro, setKhongHoTro] = useState(false);
  useEffect(() => {
    if (!ban) return;
    let huy = false;
    trangThaiNhac()
      .then((s) => !huy && setKhongHoTro(s === 'khong-ho-tro'))
      .catch(() => {});
    return () => {
      huy = true;
    };
  }, [ban]);
  if (!ban) return null;
  const nd = NOI_DUNG[ban];
  const xong = (bat: boolean) => {
    const notif = bat ? { ...state.notif, [nd.khoa]: true } : state.notif;
    patch({ notif, hoiNhacBan: { ...state.hoiNhacBan, [ban]: true } });
    if (bat) {
      // gọi xin quyền ngay trong lúc bấm, không chờ gì trước
      askPermission()
        .then((ok) => (ok ? rescheduleAll({ ...state, notif }) : 0))
        .catch(() => 0);
    }
    onDong();
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => xong(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,23,18,0.45)' }}>
        <View style={{ margin: 12, marginBottom: 12 + insets.bottom, padding: 18, borderRadius: 20, backgroundColor: coi.card, gap: 8 }}>
          <Text style={{ fontSize: 19, fontWeight: '700', color: coi.ink }}>{nd.tieuDe}</Text>
          <Text style={{ fontSize: 15, lineHeight: 22, color: coi.soft }}>{nd.loi}</Text>
          {khongHoTro && <Text style={{ fontSize: 13, lineHeight: 19, color: coi.soft }}>{ghiChuNhac()}</Text>}
          <View style={{ gap: 6, marginTop: 6 }}>
            <Nut chu="Bật nhắc" chinh onPress={() => xong(true)} />
            <Nut chu="Để sau" onPress={() => xong(false)} />
          </View>
          <Text style={{ fontSize: 12, color: light.soft, textAlign: 'center' }}>Bật, tắt trong mục Tôi.</Text>
        </View>
      </View>
    </Modal>
  );
}

/** Nút như hộp hỏi bật nhắc giỗ (HoiBatNhac): nút chính nền vàng, nút phụ chữ nhạt. */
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
