import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { CaiAppThe } from '@/components/CaiApp';
import { StepHeader } from '@/components/Steps';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { anhDaiDien } from '@/lib/anhDaiDien';
import { FLAGS } from '@/lib/flags';
import { useStore } from '@/lib/store';
import { XUNG_HO, light } from '@/lib/theme';

export default function Step1() {
  const { state, setProfile } = useStore();
  const p = state.profile;

  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) {
      setProfile({ hasPhoto: true, photoUri: await anhDaiDien(res.assets[0].uri) });
    }
  }

  return (
    <Screen avoidKeyboard={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 12 }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <StepHeader step={1} />
        {/* bản web: mời thêm vào màn hình chính trước khi bắt đầu (app điện thoại không hiện) */}
        <CaiAppThe />
        <View style={{ marginTop: 12 }}>
          <H1>Bạn xưng hô thế nào?</H1>
          <Body>Bắt buộc chọn 1. Bạn sẽ là nhân vật này trong Phật đường khi cùng tụng kinh.</Body>
        </View>

        <View style={{ alignSelf: 'center', marginTop: 12, width: 160, height: 160 }}>
          <View
            style={{
              width: 160,
              height: 160,
              borderRadius: 80,
              backgroundColor: light.circle,
              alignItems: 'center',
              justifyContent: 'flex-end',
              overflow: 'hidden',
            }}
          >
            {p.xungHo ? (
              <Avatar xungHo={p.xungHo} size={126} />
            ) : (
              <View style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
                <Text style={{ color: light.soft, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>Chọn nhân vật{'\n'}bên dưới</Text>
              </View>
            )}
          </View>
          {FLAGS.PHOTO_UPLOAD && p.hasPhoto && p.photoUri ? (
            <Image
              source={{ uri: p.photoUri }}
              accessibilityLabel="Ảnh của bạn đã được thêm"
              style={{
                position: 'absolute',
                right: -10,
                bottom: 0,
                width: 52,
                height: 52,
                borderRadius: 26,
                borderWidth: 2.5,
                borderColor: light.accent,
              }}
            />
          ) : null}
        </View>

        {/* 6 nhân vật như trong Phật đường: hàng trên Anh, Chú, Ông; hàng dưới Chị, Cô, Bà */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {XUNG_HO.map((x) => {
            const on = p.xungHo === x.key;
            return (
              <Pressable
                key={x.key}
                accessibilityRole="button"
                accessibilityLabel={x.label}
                accessibilityState={{ selected: on }}
                onPress={() => setProfile({ xungHo: x.key })}
                style={{
                  flexBasis: '30%',
                  flexGrow: 1,
                  alignItems: 'center',
                  paddingVertical: 8,
                  borderRadius: 16,
                  backgroundColor: light.card,
                  borderWidth: 3,
                  borderColor: on ? light.accent : 'transparent',
                }}
              >
                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: light.circle, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
                  <Avatar xungHo={x.key} size={52} />
                </View>
                <Text style={{ marginTop: 4, fontSize: 14, fontWeight: '600', color: light.ink }}>{x.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {FLAGS.PHOTO_UPLOAD && (
          <View
            style={{
              marginTop: 10,
              padding: 12,
              borderRadius: 14,
              backgroundColor: light.card,
              borderWidth: 1,
              borderColor: light.hairline,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: light.ink }}>
              Ảnh của bạn <Text style={{ fontWeight: '400', color: light.soft }}>(không bắt buộc)</Text>
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Btn
                title={p.hasPhoto ? 'Đổi ảnh' : 'Tải ảnh lên'}
                variant="outline"
                bg={light.fieldBorder}
                fg={light.ink}
                onPress={pickPhoto}
                style={{ minHeight: 44, flexShrink: 0 }}
              />
              {p.hasPhoto && (
                <Btn
                  title="Xóa ảnh"
                  variant="ghost"
                  onPress={() => setProfile({ hasPhoto: false, photoUri: undefined })}
                  style={{ minHeight: 44, flexShrink: 0 }}
                />
              )}
            </View>
            <Text style={{ fontSize: 12, lineHeight: 17, color: light.soft, marginTop: 8 }}>
              Ảnh chỉ hiện trong khung tên khi người khác chạm vào hình của bạn, không hiện công khai.
            </Text>
          </View>
        )}

        <View style={{ marginTop: 10 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: light.ink }}>
            Pháp danh <Text style={{ fontWeight: '400', color: light.accentText }}>(khuyến khích)</Text>
          </Text>
          <TextInput
            value={p.ten}
            onChangeText={(t) => setProfile({ ten: t })}
            placeholder="Ví dụ: Minh Tâm"
            placeholderTextColor="#9C8E78"
            maxLength={30}
            returnKeyType="done"
            style={{
              marginTop: 6,
              minHeight: 48,
              paddingHorizontal: 14,
              borderWidth: 1,
              borderColor: light.fieldBorder,
              borderRadius: 12,
              backgroundColor: light.field,
              color: light.ink,
              fontSize: 16,
            }}
          />
          <Text style={{ fontSize: 12, lineHeight: 17, color: light.soft, marginTop: 6 }}>
            Chưa có pháp danh thì nhập tên bạn, hoặc để trống sẽ hiện là "Phật tử".
          </Text>
        </View>
      </ScrollView>

      <Btn
        title={p.xungHo ? 'Tiếp tục' : 'Chọn cách xưng hô để tiếp tục'}
        disabled={!p.xungHo}
        onPress={() => router.push('/onboarding/chon-chua')}
      />
    </Screen>
  );
}
