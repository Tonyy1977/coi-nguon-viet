import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SapCo, TrangPhuHeader, coiCard } from '@/components/home/parts';
import { Icon, IconName } from '@/components/Icon';
import { Screen } from '@/components/ui';
import { sapXepGio } from '@/lib/gio';
import { gioLine } from '@/lib/home';
import { useStore } from '@/lib/store';
import { todaySolar } from '@/lib/time';
import { coi } from '@/lib/theme';
import { tenBaiKhan } from '@/lib/vankhan';

/**
 * Gia đình: gom những phần đã có của gia đình (ngày giỗ, bàn thờ, văn khấn)
 * và nói trước những phần sắp làm.
 */
export default function GiaDinh() {
  const { state } = useStore();
  const dao = state.tonGiao ?? 'khong';
  const gio = sapXepGio(state.gio, todaySolar()).slice(0, 3);
  return (
    <Screen>
      <TrangPhuHeader title="Gia đình" sub="Gắn kết yêu thương" />
      <ScrollView contentContainerStyle={{ paddingTop: 14, paddingBottom: 16 }}>
        <View style={[coiCard, { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40 }}>
            <Icon name="calendar-dots" size={24} color={coi.orange} />
            <Text accessibilityRole="header" style={{ flex: 1, marginLeft: 10, fontSize: 17, fontWeight: '700', color: coi.ink }}>
              Ngày giỗ
            </Text>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push({ pathname: '/gio/them', params: { loai: 'gio' } })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: coi.link }}>+ Thêm</Text>
            </Pressable>
          </View>
          {gio.length === 0 && (
            <Text style={{ fontSize: 14, color: coi.soft, paddingVertical: 8 }}>
              Chưa có ngày giỗ. Thêm ngày giỗ để được nhắc trước và có sẵn văn khấn.
            </Text>
          )}
          {gio.map((g) => (
            <Pressable
              key={g.id}
              accessibilityRole="button"
              onPress={() => router.push('/lich')}
              style={{ paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: coi.hair }}
            >
              <Text style={{ fontSize: 16, fontWeight: '700', color: coi.ink }}>Giỗ {g.ten}</Text>
              <Text style={{ fontSize: 14, color: coi.soft, marginTop: 2 }}>{gioLine(g.toi)}</Text>
            </Pressable>
          ))}
        </View>

        <Row icon="incense" title="Bàn thờ gia đình" sub={dao === 'cong' ? 'Thắp nến, ảnh thờ ông bà' : 'Thắp hương, ảnh thờ gia tiên'} onPress={() => router.navigate('/ban-tho')} />
        <Row
          icon="book"
          title={tenBaiKhan(dao)}
          sub={dao === 'cong' ? 'Lời cầu nguyện soạn sẵn cho gia đình' : 'Bài khấn soạn sẵn, tự điền tên gia chủ'}
          onPress={() => router.push('/van-khan')}
        />

        <SapCo
          icon={<Icon name="house-heart" size={40} color={coi.orange} />}
          title="Cây gia phả gia đình"
          items={['Ông bà, cha mẹ, con cháu trong một cây', 'Ngày sinh, ngày mất, ngày giỗ gắn với từng người', 'Album ảnh và kỷ niệm của gia đình']}
        />
      </ScrollView>
    </Screen>
  );
}

function Row({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [coiCard, { marginTop: 10, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { opacity: 0.85 }]}
    >
      <Icon name={icon} size={30} color={coi.orange} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: coi.ink }}>{title}</Text>
        <Text style={{ fontSize: 14, color: coi.soft, marginTop: 2 }}>{sub}</Text>
      </View>
      <Icon name="chevron" size={18} color={coi.link} />
    </Pressable>
  );
}
