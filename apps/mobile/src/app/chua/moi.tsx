import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';
import { KEO_CAT_BAN_PHIM } from '@/components/banPhim';

/** Chùa chưa có trên app: người dùng để lại tên chùa để được báo khi chùa tham gia. */
export default function MoiChua() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const { state, patch } = useStore();
  const [ten, setTen] = useState(q?.trim() ?? '');
  const [city, setCity] = useState('');
  const [nguoi, setNguoi] = useState('');
  const [sdt, setSdt] = useState('');
  const [done, setDone] = useState(false);
  const ok = ten.trim().length > 0;

  const send = () => {
    if (!ok) return;
    patch({ chuaMoi: [...state.chuaMoi, { id: `m${Date.now()}`, ten: ten.trim(), city: city.trim(), nguoi: nguoi.trim(), sdt: sdt.trim() }] });
    setDone(true);
  };

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}>
        <Icon name="back" size={24} color={light.ink} />
      </Pressable>
      <H1>Mời chùa của bạn</H1>
      {done ? (
        <View style={{ flex: 1 }}>
          <Body style={{ marginTop: 8, fontSize: 16, lineHeight: 24 }}>
            Đã ghi nhận “{ten.trim()}”. Chùa cần được xác minh trước khi lên app. Khi chùa tham gia, bạn sẽ thấy chùa trong danh sách và nút Kết nối.
          </Body>
          <Body style={{ marginTop: 10 }}>Bạn có thể nhờ thầy hoặc ban quản trị chùa liên hệ để đưa chùa lên app.</Body>
          <View style={{ marginTop: 16 }}>
            <Btn title="Xong" onPress={() => router.back()} />
          </View>
        </View>
      ) : (
        <>
          <Body style={{ marginTop: 4 }}>Chùa chưa đưa thông tin lên app nên chưa tìm thấy. Cho mình biết chùa của bạn, mình sẽ mời chùa tham gia.</Body>
          <ScrollView style={{ marginTop: 10 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode={KEO_CAT_BAN_PHIM}>
            <Text style={s.label}>Tên chùa</Text>
            <TextInput value={ten} onChangeText={setTen} placeholder="Ví dụ: Chùa Liên Hoa" placeholderTextColor="#9C8E78" maxLength={60} style={s.input} />
            <Text style={[s.label, { marginTop: 14 }]}>Thành phố</Text>
            <TextInput value={city} onChangeText={setCity} placeholder="Ví dụ: Garden Grove, CA" placeholderTextColor="#9C8E78" maxLength={60} style={s.input} />
            <Text style={[s.label, { marginTop: 14 }]}>
              Người liên hệ ở chùa <Text style={{ fontWeight: '400', color: light.soft }}>(không bắt buộc)</Text>
            </Text>
            <TextInput value={nguoi} onChangeText={setNguoi} placeholder="Ví dụ: Thầy trụ trì, ban quản trị" placeholderTextColor="#9C8E78" maxLength={60} style={s.input} />
            <Text style={[s.label, { marginTop: 14 }]}>
              Số điện thoại liên hệ <Text style={{ fontWeight: '400', color: light.soft }}>(không bắt buộc)</Text>
            </Text>
            <TextInput value={sdt} onChangeText={setSdt} placeholder="Ví dụ: (714) 555-0123" placeholderTextColor="#9C8E78" keyboardType="phone-pad" maxLength={20} style={s.input} />
            <Body style={{ marginTop: 8, fontSize: 12 }}>Thông tin này chỉ dùng để mời chùa, không hiện công khai.</Body>
          </ScrollView>
          <View style={{ marginTop: 8 }}>
            <Btn title="Gửi" disabled={!ok} onPress={send} />
          </View>
        </>
      )}
    </Screen>
  );
}

const s = {
  label: { fontSize: 14, fontWeight: '600' as const, color: light.ink },
  input: {
    marginTop: 6,
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: light.fieldBorder,
    borderRadius: 12,
    backgroundColor: light.field,
    color: light.ink,
    fontSize: 16,
  },
};
