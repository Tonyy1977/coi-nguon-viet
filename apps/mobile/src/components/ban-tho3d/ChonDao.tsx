import { Text, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import type { TonGiao } from '@/lib/tonGiao';
import { ACCENT, EDGE, GOLD } from './ui';

const CHON: { key: TonGiao; label: string }[] = [
  { key: 'phat', label: 'Phật giáo' },
  { key: 'cong', label: 'Công giáo' },
  { key: 'khong', label: 'Giữ Ngũ tự' },
];

/**
 * Lần đầu vào Thờ phụng: hỏi đạo một lần ngay trên bàn thờ trên (người mới mặc định Ngũ tự, nhưng phần đông theo Phật giáo
 * hoặc Công giáo). Chạm một lần là bàn thờ đổi theo và không hỏi lại; đổi lại ở trang Tôn giáo.
 */
export function ChonDao({ onChon }: { onChon: (d: TonGiao) => void }) {
  return (
    <View
      style={{
        position: 'absolute',
        left: 10,
        right: 10,
        top: 10,
        padding: 12,
        borderRadius: 16,
        backgroundColor: 'rgba(24,14,8,0.9)',
        borderWidth: 1,
        borderColor: EDGE,
      }}
    >
      <Text style={{ color: GOLD, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Bàn thờ theo đạo của bạn</Text>
      <Text style={{ color: '#E9D9B8', fontSize: 12.5, textAlign: 'center', marginTop: 2 }}>Chọn một lần, đổi lại được ở trang Tôn giáo.</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {CHON.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            onPress={() => onChon(o.key)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 40,
              paddingHorizontal: 4,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: ACCENT,
              backgroundColor: o.key === 'khong' ? 'transparent' : 'rgba(212,169,90,0.16)',
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: ACCENT }}>
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
