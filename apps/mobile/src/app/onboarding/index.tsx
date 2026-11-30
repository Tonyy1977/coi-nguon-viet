import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { CaiAppThe } from '@/components/CaiApp';
import { Btn, Screen } from '@/components/ui';
import { GIOI_TINH, GioiTinh, NHOM_TUOI, NhomTuoi, gioiTinhCua, nhanXungHo, xungHoTheo } from '@/lib/hoSo';
import { useStore } from '@/lib/store';
import { light, XungHo } from '@/lib/theme';
import { KEO_CAT_BAN_PHIM } from '@/components/banPhim';

/**
 * Màn đầu một trang (mẫu Khoa, 29/11/2026): giới tính, nhóm tuổi (bắt buộc) và tên hiển thị (không bắt buộc), rồi vào thẳng
 * trang chủ. Không hỏi đạo, chùa, thông báo ở đây (app nay đa tôn giáo):
 * - nhân vật / xưng hô suy ra từ giới tính + tuổi (hoSo.xungHoTheo), đổi lại ở trang Tôn giáo;
 * - bàn thờ mặc định Ngũ tự, hỏi đạo một lần khi vào Thờ phụng; chùa / nhà thờ chọn ở trang Tôn giáo;
 * - hỏi bật nhắc khi có ngày giỗ đầu tiên (HoiBatNhac).
 * Mục Tôi → Đổi mở lại màn này để sửa (nút Lưu).
 */
export default function ManDau() {
  const { state, patch } = useStore();
  const p = state.profile;
  const dangSua = state.onboarded;
  // dữ liệu cũ (trước màn này) chỉ có xưng hô: suy ra giới tính, nhóm tuổi để trống
  const g0 = p.gioiTinh ?? gioiTinhCua(p.xungHo);
  const [g, setG] = useState<GioiTinh | undefined>(g0);
  const [t, setT] = useState<NhomTuoi | undefined>(p.nhomTuoi);
  const [ten, setTen] = useState(p.ten);

  // Giữ nguyên giới tính, tuổi thì giữ nhân vật đang có (có thể đã tự chọn ở trang Tôn giáo); đổi thì suy lại.
  const doi = g !== g0 || t !== p.nhomTuoi;
  const xh: XungHo | null = !g ? null : !doi && p.xungHo ? p.xungHo : t ? xungHoTheo(g, t) : null;

  function luu() {
    if (!g || !xh) return;
    patch({ onboarded: true, profile: { ...p, gioiTinh: g, nhomTuoi: t ?? p.nhomTuoi, xungHo: xh, ten: ten.trim() } });
    if (dangSua) router.back();
    else router.replace('/');
  }

  return (
    <Screen avoidKeyboard="scroll">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16, width: '100%', maxWidth: 520, alignSelf: 'center' }}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={KEO_CAT_BAN_PHIM}
      >
        {/* bản web: mời thêm vào màn hình chính trước khi bắt đầu (app điện thoại không hiện) */}
        {!dangSua && <CaiAppThe />}

        <View style={{ marginTop: 12, padding: 20, borderRadius: 20, backgroundColor: '#F4EEE2' }}>
          <Text style={{ textAlign: 'center', fontSize: 34, lineHeight: 42, fontWeight: '800', color: light.accentText }}>Cội Nguồn Việt</Text>
          <Text style={{ textAlign: 'center', fontSize: 19, color: light.soft, marginTop: 6 }}>
            {dangSua ? 'Sửa thông tin của bạn' : 'Chào mừng bạn!'}
          </Text>
          <View style={{ height: 1, backgroundColor: light.hairline, marginTop: 18 }} />

          <TieuDe>Giới tính của bạn</TieuDe>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {GIOI_TINH.map((o) => (
              <O key={o.key} label={o.label} on={g === o.key} onPress={() => setG(o.key)} h={58} size={20} />
            ))}
          </View>

          <TieuDe>Bạn thuộc nhóm tuổi nào?</TieuDe>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {NHOM_TUOI.map((o) => (
              <O key={o.key} label={o.label} on={t === o.key} onPress={() => setT(o.key)} h={52} size={18} full={o.key === '65+'} />
            ))}
          </View>

          {/* nhân vật suy ra từ giới tính + tuổi: cho người dùng thấy ngay vì sao app hỏi */}
          {xh && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 10, borderRadius: 14, backgroundColor: light.card }}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: light.circle, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
                <Avatar xungHo={xh} size={46} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: light.ink }}>
                  Nhân vật của bạn: <Text style={{ fontWeight: '700' }}>{nhanXungHo(xh)}</Text>
                </Text>
                <Text style={{ fontSize: 12.5, color: light.soft, marginTop: 1 }}>Đổi được sau ở trang Tôn giáo.</Text>
              </View>
            </View>
          )}

          <TieuDe>Tên hiển thị</TieuDe>
          <TextInput
            value={ten}
            onChangeText={setTen}
            placeholder="Nhập tên hoặc biệt danh của bạn"
            placeholderTextColor="#9C8E78"
            maxLength={30}
            returnKeyType="done"
            accessibilityLabel="Tên hiển thị"
            style={{
              minHeight: 54,
              paddingHorizontal: 14,
              borderWidth: 1,
              borderColor: light.fieldBorder,
              borderRadius: 12,
              backgroundColor: light.field,
              color: light.ink,
              fontSize: 17,
            }}
          />
          <Text style={{ fontSize: 14, color: light.soft, marginTop: 6 }}>Không bắt buộc</Text>

          <Btn title={dangSua ? 'Lưu' : 'Bắt đầu'} disabled={!xh} onPress={luu} style={{ marginTop: 18 }} />
          {dangSua && <Btn title="Hủy" variant="ghost" onPress={() => router.back()} style={{ minHeight: 44, marginTop: 4 }} />}
        </View>
      </ScrollView>
    </Screen>
  );
}

function TieuDe({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', color: light.ink, marginTop: 20, marginBottom: 12 }}>
      {children}
    </Text>
  );
}

/** Ô chọn: chọn rồi viền vàng, nền vàng nhạt. */
function O({ label, on, onPress, h, size, full }: { label: string; on: boolean; onPress: () => void; h: number; size: number; full?: boolean }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexBasis: full ? '100%' : '30%',
        flexGrow: 1,
        minHeight: h,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? light.chip : light.card,
        borderWidth: on ? 2 : 1,
        borderColor: on ? light.accent : light.fieldBorder,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontSize: size, fontWeight: on ? '700' : '500', color: on ? light.chipText : light.ink }}>{label}</Text>
    </Pressable>
  );
}
