import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { VanKhanText } from '@/components/VanKhanText';
import { useStore } from '@/lib/store';
import { dark } from '@/lib/theme';
import { VanKhanDoc } from '@/lib/vankhan';
import { KHAN_SIZES } from '@/lib/vankhan-doc';

const WOOD = '#2B1810';
const WOOD_EDGE = '#6B4A22';

function Pill({ label, onPress, disabled, a11y }: { label: string; onPress: () => void; disabled?: boolean; a11y: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={onPress}
      style={{ minWidth: 40, height: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: dark.accent, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}
    >
      <Text style={{ color: dark.accent, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Bảng lời khấn hiện ngay trên bàn thờ, để vừa đọc vừa thấy bàn thờ. */
export function KhanPanel({ doc, onClose }: { doc: VanKhanDoc; onClose: () => void }) {
  useKeepAwake();
  const { state, patch } = useStore();
  const idx = Math.min(Math.max(state.kinhFont, 0), KHAN_SIZES.length - 1);
  const needsGiaChu = doc.missing.some((m) => m !== 'tên người được giỗ');
  return (
    <View style={{ flex: 1, backgroundColor: WOOD, borderRadius: 16, borderWidth: 1.5, borderColor: WOOD_EDGE, padding: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: 'serif', fontSize: 16, fontWeight: '600', color: '#F0C060' }}>
          {doc.title}
        </Text>
        <Pill label="A−" a11y="Giảm cỡ chữ" disabled={idx <= 0} onPress={() => patch({ kinhFont: idx - 1 })} />
        <Pill label="A+" a11y="Tăng cỡ chữ" disabled={idx >= KHAN_SIZES.length - 1} onPress={() => patch({ kinhFont: idx + 1 })} />
        <Pill label="Xong" a11y="Đóng lời khấn" onPress={onClose} />
      </View>
      {needsGiaChu && (
        <Pressable accessibilityRole="button" onPress={() => router.push('/van-khan/gia-chu')} style={{ marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#3A2410' }}>
          <Text style={{ color: dark.ink, fontSize: 13, lineHeight: 18 }}>
            Điền {doc.missing.filter((m) => m !== 'tên người được giỗ').join(', ')} để bài tự điền. <Text style={{ color: '#F0C060', fontWeight: '700' }}>Điền ngay</Text>
          </Text>
        </Pressable>
      )}
      <ScrollView style={{ flex: 1, marginTop: 10 }} showsVerticalScrollIndicator={false}>
        <VanKhanText paragraphs={doc.paragraphs} size={KHAN_SIZES[idx]} color={dark.ink} blank="#F0C060" />
      </ScrollView>
    </View>
  );
}
