import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { SapCo, coiCard } from '@/components/home/parts';
import { Icon } from '@/components/Icon';
import { ChuaList } from '@/components/ton-giao/ChuaList';
import { H1, Screen } from '@/components/ui';
import { nhanXungHo } from '@/lib/hoSo';
import { useStore } from '@/lib/store';
import { TON_GIAO, TonGiao } from '@/lib/tonGiao';
import { coi, light } from '@/lib/theme';

export default function TonGiaoTab() {
  const { state, patch, displayName, tenPhatDuong } = useStore();
  const tg: TonGiao = state.tonGiao ?? 'khong';
  const p = state.profile;
  // Khác (không theo đạo) vẫn kết nối chùa / nhà thờ gần nhà để đi chùa, đi lễ (Khoa, 29/11/2026): có nút gạt Chùa · Nhà thờ.
  // Kết nối chỉ phục vụ đi chùa, đi lễ: không đổi bàn thờ hay văn khấn (vẫn theo lựa chọn Khác).
  const [noi, setNoi] = useState<'chua' | 'nha-tho'>('chua');
  const xemChua = tg === 'phat' || (tg === 'khong' && noi === 'chua');
  const xemNhaTho = tg === 'cong' || (tg === 'khong' && noi === 'nha-tho');

  // Đổi tôn giáo: bàn thờ trên, bàn thờ gia tiên và nghi thức (thắp, khấn / cầu nguyện) đổi theo; ảnh thờ, ngày giỗ, chùa /
  // nhà thờ đã kết nối giữ nguyên. Đã thiết lập rồi thì hỏi lại cho chắc trước khi đổi.
  function doiDao(k: TonGiao) {
    if (k === tg) return;
    if (!state.daChonDao) {
      patch({ tonGiao: k, daChonDao: true });
      return;
    }
    const ten = TON_GIAO.find((x) => x.key === k)!.label;
    Alert.alert(
      'Thay đổi thiết lập tôn giáo?',
      `Bàn thờ và nghi thức thờ phụng sẽ được cập nhật theo ${ten}. Thông tin gia tiên và các kết nối của bạn vẫn được giữ nguyên.`,
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xác nhận', onPress: () => patch({ tonGiao: k, daChonDao: true }) },
      ],
    );
  }
  const chon = TON_GIAO.find((x) => x.key === tg)!;
  return (
    <Screen tab avoidKeyboard="scroll">
      <H1>Tôn giáo</H1>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', marginTop: 10, padding: 3, borderRadius: 14, backgroundColor: light.chip }}>
        {TON_GIAO.map((o) => {
          const on = o.key === tg;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => doiDao(o.key)}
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
      {/* lựa chọn này quyết định bàn thờ (trên và gia tiên) và nghi thức ở tab Thờ phụng */}
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/ban-tho')} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 6 }}>
        <Icon name="incense" size={16} color={coi.rust} />
        <Text style={{ flex: 1, fontSize: 13, color: light.soft }}>
          Bàn thờ: <Text style={{ color: coi.ink, fontWeight: '600' }}>{chon.ban}</Text>
        </Text>
        <Icon name="chevron" size={14} color={coi.link} />
      </Pressable>

      {tg === 'khong' && (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', alignSelf: 'flex-start', marginTop: 10, padding: 3, borderRadius: 12, backgroundColor: light.chip }}>
          {(
            [
              ['chua', 'Chùa'],
              ['nha-tho', 'Nhà thờ'],
            ] as const
          ).map(([k, label]) => {
            const on = noi === k;
            return (
              <Pressable
                key={k}
                accessibilityRole="radio"
                aria-checked={on}
                onPress={() => setNoi(k)}
                style={[{ minHeight: 36, paddingHorizontal: 20, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, on && { backgroundColor: coi.card }]}
              >
                <Text style={{ fontSize: 14, fontWeight: on ? '700' : '500', color: on ? coi.ink : light.soft }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* nhân vật, ảnh, pháp danh khi vào Phật đường (ai vào chùa cũng có, kể cả không theo đạo); Công giáo: tên thánh */}
      {(xemChua || tg === 'cong') && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/nhan-vat')}
          style={({ pressed }) => [coiCard, { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingVertical: 8, paddingHorizontal: 12, opacity: pressed ? 0.85 : 1 }]}
        >
          {xemChua && p.xungHo && (
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: light.circle, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
              <Avatar xungHo={p.xungHo} size={36} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: coi.ink }}>{xemChua ? 'Bạn trong Phật đường' : 'Tên thánh'}</Text>
            <Text numberOfLines={1} style={{ fontSize: 13, color: light.soft, marginTop: 1 }}>
              {xemChua
                ? [nhanXungHo(p.xungHo), tenPhatDuong].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ')
                : p.tenThanh?.trim()
                  ? displayName
                  : 'Thêm tên thánh (không bắt buộc)'}
            </Text>
          </View>
          <Icon name="chevron" size={14} color={coi.link} />
        </Pressable>
      )}

      {xemChua && (
        <>
          <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: coi.ink, marginTop: 12 }}>
            Chùa của bạn
          </Text>
          <ChuaList />
        </>
      )}
      {xemNhaTho && (
        <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
          <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700', color: coi.ink, marginTop: 12 }}>
            Nhà thờ của bạn
          </Text>
          <SapCo
            icon={<Icon name="church" size={40} color={coi.orange} />}
            title="Nhà thờ và giáo xứ"
            items={['Tìm và kết nối nhà thờ, giáo xứ gần bạn', 'Giờ lễ hằng ngày, Chúa Nhật và lễ trọng', 'Thông báo của giáo xứ']}
            note="Phần này đang làm."
          />
        </ScrollView>
      )}
    </Screen>
  );
}
