import { Pressable, ScrollView, Text, View } from 'react-native';
import { light } from '@/lib/theme';

/** Hàng ô số chọn ngày / tháng, kéo ngang (form ngày giỗ, sự kiện gia đình). */
export function Chips({ values, value, onPick, label, fmt = String }: {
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

/** Hàng nút chữ chọn một (loại ngày nhắc, âm / dương lịch). Xuống dòng khi máy hẹp. */
export function ChonChu<T extends string>({ ds, value, onPick, nhan }: {
  ds: { key: T; ten: string }[];
  value: T;
  onPick: (v: T) => void;
  nhan: string;
}) {
  return (
    <View accessibilityLabel={nhan} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
      {ds.map((x) => {
        const on = x.key === value;
        return (
          <Pressable
            key={x.key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            aria-selected={on}
            onPress={() => onPick(x.key)}
            style={{
              minHeight: 44,
              paddingHorizontal: 12,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? light.accent : light.field,
              borderWidth: 1,
              borderColor: on ? light.accent : light.fieldBorder,
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: on ? '600' : '400', color: on ? light.onAccent : light.ink }}>{x.ten}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const kieuForm = {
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
