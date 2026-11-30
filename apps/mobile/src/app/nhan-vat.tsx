import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Body, Btn, H1, Screen } from '@/components/ui';
import { anhDaiDien } from '@/lib/anhDaiDien';
import { FLAGS } from '@/lib/flags';
import { xungHoTheo } from '@/lib/hoSo';
import { useStore } from '@/lib/store';
import { XUNG_HO, light } from '@/lib/theme';

/**
 * Bạn theo đạo (mở từ trang Tôn giáo). Màn đầu chỉ hỏi giới tính, tuổi, tên; phần riêng của từng đạo nhập ở đây:
 * - Phật giáo: nhân vật khi vào Phật đường (mặc định theo giới tính + tuổi), ảnh (không bắt buộc), pháp danh;
 * - Khác (vào chùa): nhân vật, ảnh, không có pháp danh;
 * - Công giáo: tên thánh (ghép trước tên, vd "Giuse Minh").
 * Đổi nhân vật chỉ đổi xưng hô / hình, không đụng giới tính và nhóm tuổi đã khai (thống kê dựa trên hai mục đó).
 * Lưu ngay khi đổi, như các cài đặt khác.
 */
export default function NhanVat() {
  const { state, setProfile, tenPhatDuong } = useStore();
  const p = state.profile;
  const cong = state.tonGiao === 'cong';
  const macDinh = p.gioiTinh && p.nhomTuoi ? xungHoTheo(p.gioiTinh, p.nhomTuoi) : null;

  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled && res.assets[0]) setProfile({ hasPhoto: true, photoUri: await anhDaiDien(res.assets[0].uri) });
  }

  return (
    <Screen avoidKeyboard="scroll">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
        {cong ? (
          <>
            <H1>Tên thánh</H1>
            <Body>Ghép trước tên hiển thị của bạn, ví dụ “Giuse Minh”. Không bắt buộc.</Body>
            <O ten="Tên thánh" value={p.tenThanh ?? ''} onChange={(v) => setProfile({ tenThanh: v })} placeholder="Ví dụ: Giuse, Maria" />
          </>
        ) : (
          <>
            <H1>Bạn trong Phật đường</H1>
            <Body>Nhân vật và tên hiện khi bạn vào Phật đường cùng tụng kinh.</Body>

            {/* 6 nhân vật như trong Phật đường: hàng trên Anh, Chú, Ông; hàng dưới Chị, Cô, Bà */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
              {XUNG_HO.map((x) => {
                const on = p.xungHo === x.key;
                return (
                  <Pressable
                    key={x.key}
                    accessibilityRole="radio"
                    accessibilityLabel={x.label}
                    aria-checked={on}
                    onPress={() => setProfile({ xungHo: x.key })}
                    style={{ flexBasis: '30%', flexGrow: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 16, backgroundColor: light.card, borderWidth: 3, borderColor: on ? light.accent : 'transparent' }}
                  >
                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: light.circle, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
                      <Avatar xungHo={x.key} size={52} />
                    </View>
                    <Text style={{ marginTop: 4, fontSize: 14, fontWeight: '600', color: light.ink }}>{x.label}</Text>
                    {macDinh === x.key && <Text style={{ fontSize: 11, color: light.soft }}>theo tuổi</Text>}
                  </Pressable>
                );
              })}
            </View>

            {FLAGS.PHOTO_UPLOAD && (
              <View style={{ marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: light.card, borderWidth: 1, borderColor: light.hairline }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: light.ink }}>
                    Ảnh của bạn <Text style={{ fontWeight: '400', color: light.soft }}>(không bắt buộc)</Text>
                  </Text>
                  {p.hasPhoto && p.photoUri ? (
                    <Image source={{ uri: p.photoUri }} accessibilityLabel="Ảnh của bạn" style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: light.accent }} />
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <Btn title={p.hasPhoto ? 'Đổi ảnh' : 'Tải ảnh lên'} variant="outline" bg={light.fieldBorder} fg={light.ink} onPress={pickPhoto} style={{ minHeight: 44, flexShrink: 0 }} />
                  {p.hasPhoto && (
                    <Btn title="Xóa ảnh" variant="ghost" onPress={() => setProfile({ hasPhoto: false, photoUri: undefined })} style={{ minHeight: 44, flexShrink: 0 }} />
                  )}
                </View>
                <Text style={{ fontSize: 12, lineHeight: 17, color: light.soft, marginTop: 8 }}>
                  Ảnh chỉ hiển thị khi người khác xem thông tin nhân vật của bạn.
                </Text>
              </View>
            )}

            {state.tonGiao === 'phat' && (
              <O
                ten="Pháp danh"
                phu="(không bắt buộc)"
                value={p.phapDanh ?? ''}
                onChange={(v) => setProfile({ phapDanh: v })}
                placeholder="Ví dụ: Minh Tâm"
                ghiChu={`Trong Phật đường bạn hiện là “${tenPhatDuong}”. Không có pháp danh thì hiện tên hiển thị, chưa có tên thì hiện theo xưng hô.`}
              />
            )}
          </>
        )}
      </ScrollView>
      <Btn title="Xong" onPress={() => router.back()} />
    </Screen>
  );
}

function O({ ten, phu, value, onChange, placeholder, ghiChu }: { ten: string; phu?: string; value: string; onChange: (v: string) => void; placeholder: string; ghiChu?: string }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={{ fontSize: 14, fontWeight: '600', color: light.ink }}>
        {ten} {phu && <Text style={{ fontWeight: '400', color: light.soft }}>{phu}</Text>}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9C8E78"
        maxLength={30}
        returnKeyType="done"
        accessibilityLabel={ten}
        style={{ marginTop: 6, minHeight: 48, paddingHorizontal: 14, borderWidth: 1, borderColor: light.fieldBorder, borderRadius: 12, backgroundColor: light.field, color: light.ink, fontSize: 16 }}
      />
      {ghiChu && <Text style={{ fontSize: 12, lineHeight: 17, color: light.soft, marginTop: 6 }}>{ghiChu}</Text>}
    </View>
  );
}
