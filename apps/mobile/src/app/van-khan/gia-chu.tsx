import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';

export default function GiaChuForm() {
  const { state, patch } = useStore();
  const g = state.giaChu;
  const [hoTen, setHoTen] = useState(g.hoTen);
  const [diaChi, setDiaChi] = useState(g.diaChi);
  const [xung, setXung] = useState(g.xung);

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
      <H1>Thông tin gia chủ</H1>
      <Body style={{ marginTop: 4 }}>Điền một lần. Các bài văn khấn tự điền tên và địa chỉ này. Chỉ lưu trên máy của bạn.</Body>

      <ScrollView style={{ marginTop: 10 }} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Họ tên của bạn</Text>
        <TextInput value={hoTen} onChangeText={setHoTen} placeholder="Ví dụ: Nguyễn Văn An" placeholderTextColor="#9C8E78" maxLength={60} style={s.input} />

        <Text style={[s.label, { marginTop: 14 }]}>Địa chỉ nhà</Text>
        <TextInput
          value={diaChi}
          onChangeText={setDiaChi}
          placeholder="Ví dụ: 123 Bolsa Ave, Westminster, CA"
          placeholderTextColor="#9C8E78"
          maxLength={120}
          multiline
          style={[s.input, { minHeight: 70, paddingTop: 14, textAlignVertical: 'top' }]}
        />

        <Text style={[s.label, { marginTop: 14 }]}>Khi khấn ông bà, tổ tiên, bạn xưng là</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {(['con', 'cháu'] as const).map((v) => {
            const on = xung === v;
            return (
              <Pressable
                key={v}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setXung(v)}
                style={{
                  minWidth: 90,
                  height: 48,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? light.accent : light.field,
                  borderWidth: 1,
                  borderColor: on ? light.accent : light.fieldBorder,
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: on ? '600' : '400', color: on ? light.onAccent : light.ink }}>
                  {v === 'con' ? 'Con' : 'Cháu'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Body style={{ marginTop: 8, fontSize: 12 }}>
          Trước Phật luôn xưng "con". Mỗi ngày giỗ có thể chọn xưng khác riêng.
        </Body>
      </ScrollView>

      <View style={{ marginTop: 8 }}>
        <Btn
          title="Lưu"
          onPress={() => {
            patch({ giaChu: { hoTen: hoTen.trim(), diaChi: diaChi.trim(), xung } });
            router.back();
          }}
        />
      </View>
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
