import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from '@/components/StatusBar';
import { useKeepAwake } from 'expo-keep-awake';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { useStore } from '@/lib/store';
import { dark, light } from '@/lib/theme';
import { VanKhanText } from '@/components/VanKhanText';
import { VanKhanId, vanKhanCuaDao } from '@/lib/vankhan';
import { KHAN_SIZES as SIZES, docFor } from '@/lib/vankhan-doc';

export default function VanKhanReader() {
  useKeepAwake();
  const { id, gio: gioId, rieng: riengId } = useLocalSearchParams<{ id: VanKhanId | 'rieng'; gio?: string; rieng?: string }>();
  const { state, patch } = useStore();
  const [night, setNight] = useState(true);
  const rieng = id === 'rieng' ? state.vanKhanRieng.find((x) => x.id === riengId) : undefined;
  const dao = state.tonGiao ?? 'khong';
  const ds = vanKhanCuaDao(dao);
  const info = ds.find((v) => v.id === id) ?? ds[0];
  const g = gioId ? state.gio.find((x) => x.id === gioId) : undefined;

  const doc = useMemo(
    () => docFor({ id: id ?? ds[0].id, giaChu: state.giaChu, gio: state.gio, vanKhanRieng: state.vanKhanRieng, gioId, riengId, tonGiao: dao }),
    [id, gioId, riengId, state.giaChu, state.gio, state.vanKhanRieng, dao],
  );

  const c = night
    ? { bg: dark.bg, ink: dark.ink, soft: dark.soft, chip: dark.surface2, accent: dark.accent, onAccent: dark.onAccent, blank: '#F0C060' }
    : { bg: light.bg, ink: light.ink, soft: light.soft, chip: light.chip, accent: light.accent, onAccent: light.onAccent, blank: light.danger };
  const size = SIZES[Math.min(Math.max(state.kinhFont, 0), SIZES.length - 1)];
  const needsGiaChu = doc.missing.some((m) => m !== 'tên người được giỗ');
  const needsNguoi = doc.missing.includes('tên người được giỗ');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={night ? 'light' : 'dark'} />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 52 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="back" size={24} color={c.ink} />
        </Pressable>
        <Text style={{ flex: 1, color: c.ink, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
          {doc.title}
        </Text>
        {rieng ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/van-khan/soan', params: { id: rieng.id } })}
            style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.chip, justifyContent: 'center', marginRight: 6 }}
          >
            <Text style={{ color: c.ink, fontSize: 13, fontWeight: '600' }}>Sửa</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={night ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
          onPress={() => setNight(!night)}
          style={{ minHeight: 40, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.chip, justifyContent: 'center' }}
        >
          <Text style={{ color: c.ink, fontSize: 13, fontWeight: '600' }}>{night ? 'Nền sáng' : 'Nền tối'}</Text>
        </Pressable>
      </View>

      {(needsGiaChu || needsNguoi) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => (needsGiaChu ? router.push('/van-khan/gia-chu') : g && router.push({ pathname: '/gio/them', params: { id: g.id } }))}
          style={{ marginHorizontal: 16, marginBottom: 6, padding: 12, borderRadius: 12, backgroundColor: c.chip }}
        >
          <Text style={{ color: c.ink, fontSize: 14, lineHeight: 20 }}>
            Điền {doc.missing.join(', ')} để bài văn tự điền.{' '}
            <Text style={{ color: c.accent, fontWeight: '600' }}>Điền ngay</Text>
          </Text>
        </Pressable>
      )}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 14 }}>
        <VanKhanText paragraphs={doc.paragraphs} size={size} color={c.ink} blank={c.blank} />
        {!rieng && (
          <Text style={{ marginTop: 6, fontSize: 11, color: c.soft }}>
            Bản tham khảo. Mỗi chùa, mỗi vùng có thể khấn khác một chút. Hỏi thầy ở chùa của bạn nếu cần.
          </Text>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Giảm cỡ chữ"
          disabled={state.kinhFont <= 0}
          onPress={() => patch({ kinhFont: state.kinhFont - 1 })}
          style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: state.kinhFont <= 0 ? 0.5 : 1 }}
        >
          <Text style={{ color: c.ink, fontSize: 14, fontWeight: '600' }}>A−</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tăng cỡ chữ"
          disabled={state.kinhFont >= SIZES.length - 1}
          onPress={() => patch({ kinhFont: state.kinhFont + 1 })}
          style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: state.kinhFont >= SIZES.length - 1 ? 0.5 : 1 }}
        >
          <Text style={{ color: c.ink, fontSize: 18, fontWeight: '600' }}>A+</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
