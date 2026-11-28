import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';

const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function Chips({ values, value, onPick, label, fmt = String }: {
  values: number[];
  value: number;
  onPick: (n: number) => void;
  label: string;
  fmt?: (n: number) => string;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
      {values.map((n) => {
        const on = n === value;
        return (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onPick(n)}
            style={{
              minWidth: 48,
              height: 48,
              paddingHorizontal: 12,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? light.accent : light.field,
              borderWidth: 1,
              borderColor: on ? light.accent : light.fieldBorder,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: on ? '600' : '400', color: on ? light.onAccent : light.ink }}>{fmt(n)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function ThemGio() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, addGio, updateGio, removeGio } = useStore();
  const existing = id ? state.gio.find((g) => g.id === id) : undefined;

  const [ten, setTen] = useState(existing?.ten ?? '');
  const [ngay, setNgay] = useState(existing?.ngay ?? 1);
  const [thang, setThang] = useState(existing?.thang ?? 1);
  const [tenDayDu, setTenDayDu] = useState(existing?.tenDayDu ?? '');
  const [xung, setXung] = useState<'' | 'con' | 'cháu'>(existing?.xung ?? '');
  const [nam, setNam] = useState(existing?.namMat ? String(existing.namMat) : '');
  const [truoc3, setTruoc3] = useState(existing?.nhacTruoc ?? true);
  const [sang, setSang] = useState(existing?.nhacSang ?? true);

  const thisYear = new Date().getFullYear();
  const namNum = nam.trim() === '' ? undefined : Number(nam);
  const namOk = namNum === undefined || (Number.isInteger(namNum) && namNum >= 1900 && namNum <= thisYear);
  const canSave = ten.trim().length > 0 && namOk;

  function save() {
    const data = {
      ten: ten.trim(),
      ngay,
      thang,
      namMat: namNum,
      nhacTruoc: truoc3,
      nhacSang: sang,
      tenDayDu: tenDayDu.trim() || undefined,
      xung: xung || undefined,
    };
    if (existing) updateGio(existing.id, data);
    else addGio(data);
    router.back();
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert('Xóa ngày giỗ này?', `Giỗ ${existing.ten} sẽ không còn được nhắc.`, [
      { text: 'Không xóa', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => {
          removeGio(existing.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen avoidKeyboard={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={() => router.back()}
        style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}
      >
        <Icon name="back" size={24} color={light.ink} />
      </Pressable>
      <H1>{existing ? 'Sửa ngày giỗ' : 'Thêm ngày giỗ'}</H1>

      <ScrollView style={{ marginTop: 8 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag">
        <Text style={s.label}>Gọi là gì</Text>
        <TextInput
          value={ten}
          onChangeText={setTen}
          placeholder="Ví dụ: Ông nội, Má"
          placeholderTextColor="#9C8E78"
          maxLength={30}
          style={s.input}
        />

        <Text style={[s.label, { marginTop: 14 }]}>
          Họ tên đầy đủ <Text style={{ fontWeight: '400', color: light.soft }}>(để điền vào văn khấn, không bắt buộc)</Text>
        </Text>
        <TextInput
          value={tenDayDu}
          onChangeText={setTenDayDu}
          placeholder="Ví dụ: Nguyễn Thị Bé"
          placeholderTextColor="#9C8E78"
          maxLength={60}
          style={s.input}
        />

        <Text style={[s.label, { marginTop: 14 }]}>
          Khi khấn, bạn xưng là <Text style={{ fontWeight: '400', color: light.soft }}>(không chọn thì theo mặc định của bạn)</Text>
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {(['con', 'cháu'] as const).map((v) => {
            const on = xung === v;
            return (
              <Pressable
                key={v}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setXung(on ? '' : v)}
                style={{
                  minWidth: 80,
                  height: 48,
                  paddingHorizontal: 16,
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

        <Text style={[s.label, { marginTop: 14 }]}>Ngày mất (âm lịch)</Text>
        <Chips values={DAYS} value={ngay} onPick={setNgay} label="Ngày âm lịch" />
        <Chips values={MONTHS} value={thang} onPick={setThang} label="Tháng âm lịch" fmt={(n) => `Tháng ${n}`} />

        <Text style={[s.label, { marginTop: 14 }]}>
          Năm mất <Text style={{ fontWeight: '400', color: light.soft }}>(không bắt buộc)</Text>
        </Text>
        <TextInput
          value={nam}
          onChangeText={(t) => setNam(t.replace(/[^0-9]/g, '').slice(0, 4))}
          placeholder="Ví dụ: 2023"
          placeholderTextColor="#9C8E78"
          keyboardType="number-pad"
          style={[s.input, !namOk && { borderColor: light.danger }]}
        />
        <Text style={{ fontSize: 12, lineHeight: 17, color: namOk ? light.soft : light.danger, marginTop: 6 }}>
          {namOk
            ? 'Có năm thì app đếm giỗ lần thứ mấy. Không nhớ năm thì bỏ trống, app vẫn nhắc đúng ngày.'
            : `Năm phải từ 1900 đến ${thisYear}.`}
        </Text>

        {[
          { t: 'Nhắc trước 1 tuần', sub: 'Để kịp lo cúng, mua đồ.', v: truoc3, set: setTruoc3 },
          { t: 'Nhắc sáng hôm đó', sub: 'Thông báo lúc 7:00 sáng.', v: sang, set: setSang },
        ].map((r) => (
          <View key={r.t} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: light.ink }}>{r.t}</Text>
              <Text style={{ fontSize: 13, color: light.soft, marginTop: 2 }}>{r.sub}</Text>
            </View>
            <Switch
              accessibilityLabel={r.t}
              value={r.v}
              onValueChange={r.set}
              trackColor={{ true: light.accent, false: '#CDBF9F' }}
              thumbColor="#FFFDF7"
            />
          </View>
        ))}

        <Body style={{ marginTop: 8, fontSize: 12 }}>
          Mỗi năm app tự đổi sang ngày dương lịch để nhắc. Người mất vào tháng nhuận thì tính vào tháng đầu.
        </Body>
      </ScrollView>

      <View style={{ gap: 6, marginTop: 8 }}>
        <Btn title="Lưu" disabled={!canSave} onPress={save} />
        {existing ? (
          <Btn title="Xóa ngày giỗ này" variant="ghost" fg={light.danger} onPress={confirmDelete} style={{ minHeight: 44 }} />
        ) : (
          <Btn title="Hủy" variant="ghost" onPress={() => router.back()} style={{ minHeight: 44 }} />
        )}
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
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: light.hairline,
  },
};
