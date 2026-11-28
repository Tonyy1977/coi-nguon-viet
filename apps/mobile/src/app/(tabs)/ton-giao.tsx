import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SapCo, coiCard } from '@/components/home/parts';
import { Icon } from '@/components/Icon';
import { ChuaList } from '@/components/ton-giao/ChuaList';
import { H1, Screen } from '@/components/ui';
import { useStore } from '@/lib/store';
import { TON_GIAO, TonGiao } from '@/lib/tonGiao';
import { coi, light } from '@/lib/theme';

export default function TonGiaoTab() {
  const { state, patch } = useStore();
  const tg: TonGiao = state.tonGiao ?? 'phat';
  const chon = TON_GIAO.find((x) => x.key === tg)!;
  return (
    <Screen tab avoidKeyboard={false}>
      <H1>Tôn giáo</H1>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', marginTop: 10, padding: 3, borderRadius: 14, backgroundColor: light.chip }}>
        {TON_GIAO.map((o) => {
          const on = o.key === tg;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => patch({ tonGiao: o.key })}
              style={[
                { flex: 1, minHeight: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
                on && {
                  backgroundColor: coi.card,
                  shadowColor: coi.shadow,
                  shadowOpacity: 0.14,
                  shadowRadius: 4,
                  shadowOffset: { width: 0, height: 1 },
                  elevation: 2,
                },
              ]}
            >
              <Text style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? coi.ink : light.soft }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* lựa chọn này quyết định bàn thờ trên ở tab Thờ phụng */}
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/ban-tho')} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 }}>
        <Icon name="incense" size={16} color={coi.rust} />
        <Text style={{ flex: 1, fontSize: 13, color: light.soft }}>
          Bàn thờ trên ở Thờ phụng: <Text style={{ color: coi.ink, fontWeight: '600' }}>{chon.ban}</Text>
        </Text>
        <Icon name="chevron" size={14} color={coi.link} />
      </Pressable>

      {tg === 'phat' && (
        <>
          <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: coi.ink, marginTop: 12 }}>
            Chùa
          </Text>
          <ChuaList />
        </>
      )}
      {tg === 'cong' && (
        <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
          <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: coi.ink, marginTop: 12 }}>
            Nhà thờ
          </Text>
          <SapCo
            icon={<Icon name="church" size={40} color={coi.orange} />}
            title="Nhà thờ và giáo xứ"
            items={['Tìm và theo dõi nhà thờ, giáo xứ gần bạn', 'Giờ lễ hằng ngày, Chúa Nhật và lễ trọng', 'Thông báo của giáo xứ']}
            note="Phần này đang làm."
          />
        </ScrollView>
      )}
      {tg === 'khong' && (
        <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
          <View style={[coiCard, { padding: 16, marginTop: 14 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="incense" size={36} color={coi.orange} />
              <Text style={{ flex: 1, fontSize: 17, fontWeight: '700', color: coi.ink }}>Thờ cúng tại gia</Text>
            </View>
            <Text style={{ fontSize: 15, lineHeight: 22, color: coi.ink, marginTop: 10 }}>
              Gia đình không theo tôn giáo nào: bàn thờ trên là Ngũ tự, thờ Ngũ Vị Gia Thần (các vị thần trong nhà), chỉ có bát hương, hoa và đèn. Bàn thờ gia tiên
              vẫn như thường.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/ban-tho')}
              style={{ marginTop: 14, minHeight: 46, borderRadius: 12, backgroundColor: light.accent, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 15, fontWeight: '700', color: light.onAccent }}>Mở bàn thờ</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}
