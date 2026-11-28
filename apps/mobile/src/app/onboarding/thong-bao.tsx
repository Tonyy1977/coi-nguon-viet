import { router } from 'expo-router';
import { ScrollView, Switch, Text, View } from 'react-native';
import { StepHeader } from '@/components/Steps';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { askPermission, ghiChuNhac, rescheduleAll } from '@/lib/notify';
import { NotifPrefs, useStore } from '@/lib/store';
import { light } from '@/lib/theme';

const ROWS: { key: keyof NotifPrefs; title: string; sub: string }[] = [
  { key: 'mung1Ram', title: 'Mùng 1 và Rằm', sub: 'Nhắc vào tối hôm trước, theo lịch âm Việt.' },
  { key: 'ngayVia', title: 'Ngày vía và lễ lớn', sub: 'Phật Đản, Vu Lan, vía Quan Âm và các ngày lễ khác.' },
  { key: 'tungToi', title: 'Tụng kinh buổi tối', sub: 'Nhắc 15 phút trước giờ chùa tụng online.' },
  { key: 'chua', title: 'Thông báo từ chùa tôi theo dõi', sub: 'Khi chùa đăng thông báo mới, kèm hình.' },
];

export default function Step3() {
  const { state, patch } = useStore();
  // bản web: dặn cách nhận nhắc nếu máy này chưa nhận được (iPhone phải mở từ icon ngoài màn hình chính)
  const ghiChu = ghiChuNhac();

  async function finish(enable: boolean) {
    if (enable) {
      const ok = await askPermission();
      if (ok) await rescheduleAll(state).catch(() => 0); // bản web: máy chủ nhắc chưa chạy thì vẫn vào app
    }
    patch({ onboarded: true });
    router.replace('/');
  }

  return (
    <Screen>
      <StepHeader step={3} />
      <View style={{ marginTop: 12 }}>
        <H1>Nhắc bạn đúng lúc</H1>
        <Body>Chọn lúc nào app nên nhắc. Bạn đổi lại được trong phần Cài đặt bất cứ lúc nào.</Body>
      </View>

      <ScrollView style={{ marginTop: 14 }}>
        {ROWS.map((r) => (
          <View
            key={r.key}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: light.hairline,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: light.ink }}>{r.title}</Text>
              <Text style={{ fontSize: 13, lineHeight: 18, color: light.soft, marginTop: 2 }}>{r.sub}</Text>
            </View>
            <Switch
              accessibilityLabel={r.title}
              value={state.notif[r.key]}
              onValueChange={(v) => patch({ notif: { ...state.notif, [r.key]: v } })}
              trackColor={{ true: light.accent, false: '#CDBF9F' }}
              thumbColor="#FFFDF7"
            />
          </View>
        ))}
        <Text style={{ marginTop: 8, fontSize: 12, lineHeight: 18, color: light.soft }}>
          Điện thoại sẽ hỏi bạn cho phép thông báo. Bạn không đồng ý thì app vẫn dùng bình thường, chỉ là không nhắc.
        </Text>
        {ghiChu && <Text style={{ marginTop: 6, fontSize: 12, lineHeight: 18, color: light.soft }}>{ghiChu}</Text>}
      </ScrollView>

      <View style={{ gap: 6 }}>
        <Btn title="Bật thông báo và vào app" onPress={() => finish(true)} />
        <Btn title="Để sau, vào app" variant="ghost" onPress={() => finish(false)} style={{ minHeight: 44 }} />
      </View>
    </Screen>
  );
}
