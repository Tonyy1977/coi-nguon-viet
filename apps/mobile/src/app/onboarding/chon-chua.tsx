import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { StepHeader } from '@/components/Steps';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { TEMPLES } from '@/lib/mock';
import { searchTemples } from '@/lib/search';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';

export default function Step2() {
  const { state, toggleFollow } = useStore();
  const n = state.follows.length;
  const [q, setQ] = useState('');
  const list = searchTemples(TEMPLES, q);

  return (
    <Screen>
      <StepHeader step={2} />
      <View style={{ marginTop: 12 }}>
        <H1>Chùa bạn hay đến?</H1>
        <Body>
          Theo dõi chùa để nhận thông báo và vào Phật đường của chùa. Chọn nhiều chùa cũng được.
        </Body>
      </View>

      <TextInput
        value={q}
        onChangeText={setQ}
        autoCorrect={false}
        placeholder="Tìm tên chùa hoặc thành phố"
        placeholderTextColor="#9C8E78"
        accessibilityLabel="Tìm chùa"
        style={{
          marginTop: 14,
          minHeight: 48,
          paddingHorizontal: 14,
          borderWidth: 1,
          borderColor: light.fieldBorder,
          borderRadius: 12,
          backgroundColor: light.field,
          fontSize: 15,
          color: light.ink,
        }}
      />

      <Text style={{ marginTop: 14, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>
        GẦN BẠN · QUẬN CAM, CALIFORNIA
      </Text>

      <FlatList
        style={{ marginTop: 8 }}
        data={list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={list.length === 0 ? <Body>Không tìm thấy chùa nào với "{q.trim()}".</Body> : undefined}
        keyExtractor={(t) => t.id}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        ListFooterComponent={
          <Text style={{ marginTop: 10, fontSize: 12, lineHeight: 18, color: light.soft }}>
            Chưa thấy chùa của bạn? Chùa chưa có trên app sẽ hiện ở đây khi được xác minh. Tên chùa trên màn này là
            dữ liệu mẫu.
          </Text>
        }
        renderItem={({ item }) => {
          const on = state.follows.includes(item.id);
          return (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: 16,
                backgroundColor: light.card,
                borderWidth: 1,
                borderColor: light.hairline,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: light.ink }}>{item.name}</Text>
                <Text style={{ fontSize: 12, color: light.soft, marginTop: 2 }}>
                  {item.city.split(',')[0]} · {String(item.miles).replace('.', ',')} dặm
                </Text>
                <Text style={{ fontSize: 12, color: light.ok, marginTop: 2, fontWeight: '500' }}>
                  ✓ Đã xác minh · {item.followers} người theo dõi
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => toggleFollow(item.id)}
                style={{
                  minHeight: 44,
                  minWidth: 96,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? light.accent : 'transparent',
                  borderWidth: on ? 0 : 1,
                  borderColor: light.accent,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: on ? light.onAccent : light.accentText }}>
                  {on ? 'Đang theo dõi' : 'Theo dõi'}
                </Text>
              </Pressable>
            </View>
          );
        }}
      />

      <View style={{ gap: 6, marginTop: 8 }}>
        <Btn
          title={n > 0 ? `Tiếp tục (${n} chùa)` : 'Tiếp tục'}
          onPress={() => router.push('/onboarding/thong-bao')}
        />
        <Btn title="Bỏ qua, chọn sau" variant="ghost" onPress={() => router.push('/onboarding/thong-bao')} style={{ minHeight: 44 }} />
      </View>
    </Screen>
  );
}
