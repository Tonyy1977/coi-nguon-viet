import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { hoiHuyKetNoi } from '@/components/ton-giao/hoiHuyKetNoi';
import { Body, Btn, Card, H1, Label, Screen } from '@/components/ui';
import { fmtSolar, thuTrongTuan } from '@/lib/gio';
import { POSTS, TEMPLES } from '@/lib/mock';
import { useStore } from '@/lib/store';
import { fmt12, nextObservance } from '@/lib/time';
import { light } from '@/lib/theme';

export default function TemplePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, toggleFollow, toggleMute } = useStore();
  const t = TEMPLES.find((x) => x.id === id);
  if (!t) {
    return (
      <Screen>
        <Body>Không tìm thấy chùa này.</Body>
        <Btn title="Quay lại" onPress={() => router.back()} />
      </Screen>
    );
  }
  const following = state.follows.includes(t.id);
  const muted = state.muted.includes(t.id);
  const ob = nextObservance();
  const posts = POSTS.filter((p) => p.templeId === t.id);

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={() => router.back()}
        style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}
      >
        <Icon name="back" size={24} color={light.ink} />
      </Pressable>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <View
          style={{
            height: 150,
            borderRadius: 18,
            backgroundColor: '#E6D6B4',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="temple" size={56} color="#8A6218" />
          <Text style={{ fontSize: 11, color: light.soft, marginTop: 6 }}>Ảnh bìa mẫu</Text>
        </View>

        <View style={{ marginTop: 14 }}>
          <H1>{t.name}</H1>
          <Text style={{ fontSize: 13, color: light.ok, fontWeight: '500', marginTop: 2 }}>
            ✓ Đã xác minh · {t.followers + (following ? 1 : 0)} người kết nối
          </Text>
          <Body style={{ marginTop: 2 }}>{t.city}</Body>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <Btn
            title={following ? 'Đã kết nối' : 'Kết nối'}
            variant={following ? 'solid' : 'outline'}
            bg={light.accent}
            onPress={() => (following ? hoiHuyKetNoi(() => toggleFollow(t.id)) : toggleFollow(t.id))}
            style={{ flex: 1, minHeight: 48 }}
          />
          {following && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={muted ? 'Bật chuông thông báo' : 'Tắt chuông thông báo'}
              accessibilityState={{ selected: !muted }}
              onPress={() => toggleMute(t.id)}
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: light.fieldBorder,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: muted ? 'transparent' : light.chip,
              }}
            >
              <Icon name={muted ? 'bell-off' : 'bell'} size={22} color={light.chipText} />
            </Pressable>
          )}
        </View>

        <Card style={{ marginTop: 16 }}>
          <Label color={light.accentText}>SẮP TỚI</Label>
          <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink, marginTop: 4 }}>
            Tối nay {fmt12(t.tungGio)} · Tụng Kinh Phổ Môn
          </Text>
          {ob && (
            <Body>
              {ob.observances[0].nameVi}
              {ob.observances[0].kind === 'monthly' ? ` tháng ${ob.lunar.month}` : ''} · {thuTrongTuan(ob.solar)},{' '}
              {fmtSolar(ob.solar)}
            </Body>
          )}
          <Btn
            title="Vào Phật đường"
            style={{ marginTop: 12, minHeight: 48 }}
            onPress={() => router.push({ pathname: '/phong-tung', params: { id: t.id } })}
          />
        </Card>

        <Text style={{ marginTop: 18, fontSize: 16, fontWeight: '600', color: light.ink }}>Thông báo</Text>
        <View style={{ marginTop: 8, gap: 8 }}>
          {posts.length === 0 && <Body>Chùa chưa đăng thông báo nào.</Body>}
          {posts.map((p) => (
            <Card key={p.id}>
              <Text style={{ fontSize: 12, color: light.soft }}>{p.when}</Text>
              <Text style={{ fontSize: 15, lineHeight: 21, color: light.ink, marginTop: 2 }}>{p.text}</Text>
            </Card>
          ))}
        </View>
        <Text style={{ marginTop: 10, fontSize: 11, color: light.soft }}>{t.about}</Text>
      </ScrollView>
    </Screen>
  );
}
