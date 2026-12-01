import { type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Pressable } from '@/components/Pressable';
import { cachDangNhap, dangNhapOAuth, guiMaEmail, xacNhanMaEmail, type NhaCungCap } from '@/lib/taiKhoan/dangNhap';
import { chuanMa, emailHopLe, loiDangNhap, maHopLe, MOI_CACH, type CachDangNhap } from '@/lib/taiKhoan/thuan';

/** Màu theo nơi đặt: hộp tối ở bàn thờ, hay nền sáng ở mục Tôi. */
export interface MauMoi {
  chu: string;
  phu: string;
  nhan: string;
  chuNhan: string;
  vien: string;
  nenO: string;
  chuO: string;
  loi: string;
}
export const MAU_THO: MauMoi = { chu: '#F3E7D3', phu: '#B8A48C', nhan: '#F0C060', chuNhan: '#2B1810', vien: '#D9A441', nenO: '#150E0B', chuO: '#F3E7D3', loi: '#FF9B85' };

/** Chờ chừng này mới gửi lại mã (Supabase mặc định chỉ cho gửi mỗi 60 giây). */
const CHO_GUI_LAI = 60;

/**
 * Mời tạo hồ sơ (Khoa chốt 30/11/2026: bấm Làm rõ ảnh lần đầu là mời ngay). Apple, Google bấm một chạm; email thì gửi mã 6 số
 * rồi gõ ngay trong app (không bấm link: trên iPhone, link trong email mở ra Safari chứ không vào app ở màn hình chính).
 * Bản web, Apple / Google là rời trang rồi quay về `veTrang`; `truocKhiRoiTrang` để cất những gì đang dở.
 */
export function MoiTaoHoSo({
  mau,
  tieuDe,
  loiMoi,
  veTrang,
  truocKhiRoiTrang,
  onXong,
  onDeSau,
}: {
  mau: MauMoi;
  tieuDe: string;
  loiMoi: string;
  veTrang: string;
  truocKhiRoiTrang?: () => void | Promise<void>;
  onXong: () => void;
  onDeSau: () => void;
}) {
  const [buoc, setBuoc] = useState<'chon' | 'email' | 'ma'>('chon');
  const [email, setEmail] = useState('');
  const [ma, setMa] = useState('');
  const [dang, setDang] = useState<null | NhaCungCap | 'gui' | 'xac-nhan'>(null);
  const [loi, setLoi] = useState<string | null>(null);
  /** lần gửi mã gần nhất và đồng hồ đếm lùi để gửi lại */
  const [guiLuc, setGuiLuc] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (buoc !== 'ma') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [buoc]);
  const conCho = Math.max(0, CHO_GUI_LAI - Math.floor((now - guiLuc) / 1000));
  // chỉ hiện cách đăng nhập đã bật trên Supabase (vd. chưa làm xong Apple)
  const [cach, setCach] = useState<CachDangNhap>(MOI_CACH);
  useEffect(() => {
    let song = true;
    void cachDangNhap().then((c) => {
      if (song) setCach(c);
    });
    return () => {
      song = false;
    };
  }, []);

  function doiBuoc(b: 'chon' | 'email' | 'ma') {
    setLoi(null);
    setBuoc(b);
  }

  async function oauth(ncc: NhaCungCap) {
    setLoi(null);
    setDang(ncc);
    try {
      if (Platform.OS === 'web') await truocKhiRoiTrang?.();
      const r = await dangNhapOAuth(ncc, veTrang);
      if (r === 'xong') onXong();
      else if (r === 'huy') setDang(null);
      // 'roi-trang': trang đang chuyển sang Apple / Google, giữ vòng chờ
    } catch (e) {
      setLoi(loiDangNhap(e));
      setDang(null);
    }
  }

  async function gui() {
    if (!emailHopLe(email)) {
      setLoi('Email chưa đúng. Bạn xem lại giúp.');
      return;
    }
    setLoi(null);
    setDang('gui');
    try {
      await guiMaEmail(email);
      const n = Date.now();
      setGuiLuc(n);
      setNow(n);
      setMa('');
      setBuoc('ma');
    } catch (e) {
      setLoi(loiDangNhap(e));
    } finally {
      setDang(null);
    }
  }

  async function xacNhan() {
    if (!maHopLe(ma)) {
      setLoi('Mã gồm 6 số trong email. Bạn gõ lại giúp.');
      return;
    }
    setLoi(null);
    setDang('xac-nhan');
    try {
      await xacNhanMaEmail(email, ma);
      onXong();
    } catch (e) {
      setLoi(loiDangNhap(e));
      setDang(null);
    }
  }

  const o = { backgroundColor: mau.nenO, color: mau.chuO, borderWidth: 1, borderColor: mau.vien, borderRadius: 10, paddingHorizontal: 12, height: 48, fontSize: 17 } as const;
  const ban = dang !== null;

  return (
    <View style={{ gap: 12 }}>
      <Text style={{ color: mau.nhan, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{tieuDe}</Text>
      <Text style={{ color: mau.chu, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>{loiMoi}</Text>

      {buoc === 'chon' && (
        <>
          {cach.apple && (
            <NutDangNhap
              nhan="Tiếp tục với Apple"
              nen="#000000"
              chu="#FFFFFF"
              vien="#000000"
              icon={<LogoApple />}
              dang={dang === 'apple'}
              tat={ban}
              onPress={() => void oauth('apple')}
            />
          )}
          {cach.google && (
            <NutDangNhap
              nhan="Tiếp tục với Google"
              nen="#FFFFFF"
              chu="#1F1F1F"
              vien="#DADCE0"
              icon={<LogoGoogle />}
              dang={dang === 'google'}
              tat={ban}
              onPress={() => void oauth('google')}
            />
          )}
          {cach.email && <NutDangNhap nhan="Dùng email" nen="transparent" chu={mau.vien} vien={mau.vien} tat={ban} onPress={() => doiBuoc('email')} />}
          {!cach.apple && !cach.google && !cach.email && (
            <Text style={{ color: mau.loi, fontSize: 14, textAlign: 'center' }}>Chưa mở tạo hồ sơ. Bạn thử lại sau.</Text>
          )}
        </>
      )}

      {buoc === 'email' && (
        <>
          <TextInput
            accessibilityLabel="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="vd: ten@gmail.com"
            placeholderTextColor="#8A7A66"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={() => void gui()}
            style={o}
          />
          <NutDangNhap nhan="Gửi mã vào email" nen={mau.nhan} chu={mau.chuNhan} vien={mau.nhan} dang={dang === 'gui'} tat={ban} onPress={() => void gui()} />
          <NutChu chu="‹ Cách khác" mau={mau.phu} onPress={() => doiBuoc('chon')} />
        </>
      )}

      {buoc === 'ma' && (
        <>
          <Text style={{ color: mau.phu, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>
            Mã đã gửi tới {email.trim()}. Mở email, gõ 6 số vào đây (không thấy thì xem mục Thư rác).
          </Text>
          <TextInput
            accessibilityLabel="Mã 6 số"
            value={ma}
            onChangeText={(t) => setMa(chuanMa(t).slice(0, 10))}
            placeholder="______"
            placeholderTextColor="#8A7A66"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={12}
            returnKeyType="done"
            onSubmitEditing={() => void xacNhan()}
            style={[o, { textAlign: 'center', letterSpacing: 8, fontSize: 22 }]}
          />
          <NutDangNhap nhan="Xác nhận" nen={mau.nhan} chu={mau.chuNhan} vien={mau.nhan} dang={dang === 'xac-nhan'} tat={ban} onPress={() => void xacNhan()} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <NutChu chu="‹ Đổi email" mau={mau.phu} onPress={() => doiBuoc('email')} />
            <NutChu chu={conCho > 0 ? `Gửi lại mã (${conCho} giây)` : 'Gửi lại mã'} mau={conCho > 0 ? '#7A6A56' : mau.vien} tat={conCho > 0 || ban} onPress={() => void gui()} />
          </View>
        </>
      )}

      {loi && (
        <Text accessibilityLiveRegion="polite" style={{ color: mau.loi, fontSize: 14, textAlign: 'center' }}>
          {loi}
        </Text>
      )}
      <Text style={{ color: mau.phu, fontSize: 12, lineHeight: 17, textAlign: 'center' }}>
        Hồ sơ giữ tên, giới tính, nhóm tuổi, tôn giáo bạn đã nhập. Ảnh thờ, ngày giỗ, địa chỉ vẫn chỉ nằm trên máy này.
      </Text>
      <NutChu chu="Để sau" mau={mau.phu} onPress={onDeSau} giua />
    </View>
  );
}

function NutDangNhap({ nhan, nen, chu, vien, icon, dang, tat, onPress }: { nhan: string; nen: string; chu: string; vien: string; icon?: ReactNode; dang?: boolean; tat?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      accessibilityState={{ disabled: !!tat, busy: !!dang }}
      disabled={tat}
      onPress={onPress}
      style={{ minHeight: 50, borderRadius: 12, borderWidth: 1.5, borderColor: vien, backgroundColor: nen, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: tat && !dang ? 0.6 : 1 }}
    >
      {dang ? (
        <ActivityIndicator color={chu} />
      ) : icon ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {icon}
        </View>
      ) : null}
      <Text style={{ color: chu, fontSize: 17, fontWeight: '600' }}>{nhan}</Text>
    </Pressable>
  );
}

function NutChu({ chu, mau, tat, giua, onPress }: { chu: string; mau: string; tat?: boolean; giua?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={tat} onPress={onPress} hitSlop={8} style={{ minHeight: 40, justifyContent: 'center', alignSelf: giua ? 'center' : undefined, paddingHorizontal: 6 }}>
      <Text style={{ color: mau, fontSize: 15, fontWeight: '600' }}>{chu}</Text>
    </Pressable>
  );
}

function LogoApple() {
  return (
    <Svg width={18} height={22} viewBox="0 0 24 24">
      <Path
        fill="#FFFFFF"
        d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z"
      />
    </Svg>
  );
}

function LogoGoogle() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}
