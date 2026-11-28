import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { KINH } from '@/lib/mock';
import { useStore } from '@/lib/store';
import { dark, light } from '@/lib/theme';

const SIZES = [18, 20, 23, 27, 32];

/** Chữ kinh để đọc theo buổi tụng. Chỉ hiện chữ, không có âm thanh. */
export function KinhView({ id }: { id?: string }) {
  const { state, patch } = useStore();
  const [kinhId, setKinhId] = useState(KINH.some((k) => k.id === id) ? (id as string) : KINH[0].id);
  const [night, setNight] = useState(true);
  const kinh = KINH.find((k) => k.id === kinhId)!;

  const saved = state.kinhPage[kinh.id] ?? 0;
  const [page, setPage] = useState(Math.min(saved, kinh.pages.length - 1));
  const bookmark = state.kinhPage[kinh.id];
  const size = SIZES[Math.min(Math.max(state.kinhFont, 0), SIZES.length - 1)];

  const c = night
    ? { bg: dark.bg, ink: dark.ink, soft: dark.soft, line: dark.hairline, chip: dark.surface2, accent: dark.accent, onAccent: dark.onAccent }
    : { bg: light.bg, ink: light.ink, soft: light.soft, line: light.hairline, chip: light.chip, accent: light.accent, onAccent: light.onAccent };

  function go(n: number) {
    setPage(Math.min(Math.max(n, 0), kinh.pages.length - 1));
  }
  function switchKinh(k: string) {
    setKinhId(k);
    setPage(Math.min(state.kinhPage[k] ?? 0, (KINH.find((x) => x.id === k)?.pages.length ?? 1) - 1));
  }

  const p = kinh.pages[page];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 4 }} style={{ flex: 1 }}>
        {KINH.map((k) => {
          const on = k.id === kinh.id;
          return (
            <Pressable
              key={k.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => switchKinh(k.id)}
              style={{
                minHeight: 40,
                paddingHorizontal: 14,
                borderRadius: 999,
                justifyContent: 'center',
                backgroundColor: on ? c.accent : c.chip,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: on ? c.onAccent : c.ink }}>{k.title}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={night ? 'Chuyển nền sáng' : 'Chuyển nền tối'}
          onPress={() => setNight(!night)}
          style={{ minHeight: 40, paddingHorizontal: 12, marginRight: 12, borderRadius: 999, backgroundColor: c.chip, justifyContent: 'center' }}
        >
          <Text style={{ color: c.ink, fontSize: 13, fontWeight: '600' }}>{night ? 'Nền sáng' : 'Nền tối'}</Text>
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.line }}>
          <View
            style={{
              width: `${((page + 1) / kinh.pages.length) * 100}%`,
              height: 4,
              borderRadius: 2,
              backgroundColor: c.accent,
            }}
          />
        </View>
        <Text style={{ color: c.soft, fontSize: 12, marginTop: 4 }}>
          Trang {page + 1} / {kinh.pages.length}
        </Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
        {p.title && (
          <Text style={{ fontFamily: 'serif', fontSize: size + 6, fontWeight: '600', color: c.ink, marginBottom: 12 }}>
            {p.title}
          </Text>
        )}
        <Text style={{ fontFamily: 'serif', fontSize: size, lineHeight: size * 1.65, color: c.ink }}>{p.text}</Text>
        <Text style={{ marginTop: 16, fontSize: 11, color: c.soft }}>
          Đây là chữ giữ chỗ, không phải nội dung kinh thật.
        </Text>
      </ScrollView>

      <View style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Giảm cỡ chữ"
            disabled={state.kinhFont <= 0}
            onPress={() => patch({ kinhFont: state.kinhFont - 1 })}
            style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: state.kinhFont <= 0 ? 0.5 : 1 }}
          >
            <Text style={{ color: c.ink, fontSize: 14, fontWeight: '600' }}>A−</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tăng cỡ chữ"
            disabled={state.kinhFont >= SIZES.length - 1}
            onPress={() => patch({ kinhFont: state.kinhFont + 1 })}
            style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: state.kinhFont >= SIZES.length - 1 ? 0.5 : 1 }}
          >
            <Text style={{ color: c.ink, fontSize: 18, fontWeight: '600' }}>A+</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => patch({ kinhPage: { ...state.kinhPage, [kinh.id]: page } })}
            style={{
              flex: 2,
              minHeight: 44,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: c.accent, fontSize: 14, fontWeight: '600' }}>
              {bookmark === page ? 'Đã đánh dấu trang này' : 'Đọc đến đây'}
            </Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            disabled={page === 0}
            onPress={() => go(page - 1)}
            style={{ flex: 1, minHeight: 54, borderRadius: 14, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: page === 0 ? 0.5 : 1 }}
          >
            <Text style={{ color: c.ink, fontSize: 16, fontWeight: '600' }}>Trang trước</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={page === kinh.pages.length - 1}
            onPress={() => go(page + 1)}
            style={{ flex: 1, minHeight: 54, borderRadius: 14, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', opacity: page === kinh.pages.length - 1 ? 0.5 : 1 }}
          >
            <Text style={{ color: c.onAccent, fontSize: 16, fontWeight: '600' }}>Trang sau</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
