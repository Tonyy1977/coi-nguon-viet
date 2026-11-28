import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';
import { TOKENS } from '@/lib/vankhan';

/** Soạn bài văn khấn riêng: tự nhập nội dung, lưu lại trên máy. */
export default function SoanVanKhan() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, patch } = useStore();
  const cu = id ? state.vanKhanRieng.find((x) => x.id === id) : undefined;
  const [title, setTitle] = useState(cu?.title ?? '');
  const [body, setBody] = useState(cu?.body ?? '');
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKb(true));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  const ok = title.trim().length > 0 && body.trim().length > 0;

  const save = () => {
    if (!ok) return;
    const item = { id: cu?.id ?? `r${Date.now()}`, title: title.trim(), body: body.trim() };
    patch({ vanKhanRieng: cu ? state.vanKhanRieng.map((x) => (x.id === cu.id ? item : x)) : [...state.vanKhanRieng, item] });
    router.replace({ pathname: '/van-khan/[id]', params: { id: 'rieng', rieng: item.id } });
  };

  const remove = () => {
    if (!cu) return;
    Alert.alert('Xóa bài này?', `"${cu.title}" sẽ bị xóa khỏi máy của bạn.`, [
      { text: 'Giữ lại', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => {
          patch({ vanKhanRieng: state.vanKhanRieng.filter((x) => x.id !== cu.id) });
          router.dismissTo('/van-khan');
        },
      },
    ]);
  };

  return (
    <Screen>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.back()} style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}>
        <Icon name="back" size={24} color={light.ink} />
      </Pressable>
      <H1>{cu ? 'Sửa bài văn khấn' : 'Soạn bài văn khấn'}</H1>
      <Body style={{ marginTop: 4 }}>Gõ hoặc dán nội dung của bạn. Bài được lưu trên máy và mở đọc như các bài có sẵn.</Body>

      <ScrollView style={{ marginTop: 10, flex: 1 }} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Tên bài</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="Ví dụ: Khấn tân gia" placeholderTextColor="#9C8E78" maxLength={50} style={s.input} />

        <Text style={[s.label, { marginTop: 14 }]}>Nội dung</Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Mỗi dòng là một đoạn."
          placeholderTextColor="#9C8E78"
          multiline
          style={[s.input, { minHeight: 240, paddingTop: 14, textAlignVertical: 'top', lineHeight: 24 }]}
        />

        <View style={{ height: 12 }} />
      </ScrollView>

      <View style={{ paddingTop: 8 }}>
        <Text style={{ fontSize: 12, color: light.soft }}>Chạm để chèn chỗ tự điền vào cuối bài</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {TOKENS.map((t) => (
            <Pressable
              key={t.key}
              accessibilityRole="button"
              onPress={() => setBody((b) => `${b}${b && !/[\s\n]$/.test(b) ? ' ' : ''}${t.key}`)}
              style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: light.chip, justifyContent: 'center' }}
            >
              <Text style={{ color: light.ink, fontSize: 14, fontWeight: '600' }}>+ {t.label}</Text>
            </Pressable>
          ))}
        </View>
        {!kb && (
          <Body style={{ marginTop: 8, fontSize: 12 }}>
            Khi mở đọc, {'{ten}'}, {'{diachi}'}, {'{ngay}'} tự thành họ tên, địa chỉ gia chủ và ngày âm lịch hôm nay. Không dùng thì cứ để nguyên chữ của bạn.
          </Body>
        )}
      </View>

      <View style={{ marginTop: 8, gap: 8 }}>
        <Btn title="Lưu bài" onPress={save} style={{ opacity: ok ? 1 : 0.5 }} />
        {cu && !kb ? <Btn title="Xóa bài này" variant="outline" onPress={remove} /> : null}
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
