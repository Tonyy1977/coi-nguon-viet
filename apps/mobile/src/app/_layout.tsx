import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlertHost } from '@/components/AlertHost';
import { useMoTuThongBao } from '@/lib/moTuThongBao';
import { StoreProvider, useStore } from '@/lib/store';
import { TaiKhoanProvider } from '@/lib/taiKhoan/TaiKhoan';

/** Mở thẳng một màn (bấm link, trang web vừa tải lại, mở từ icon ngoài màn hình chính) thì vẫn có trang chủ nằm dưới:
 *  nút quay lại / Ra ngoài về được trang chủ thay vì đứng yên. Đi trong app thì vẫn quay lại màn vừa rời như cũ. */
export const unstable_settings = { anchor: '(tabs)' };

/** Bấm thông báo có đường dẫn (vd. nhắc tụng kinh) thì mở đúng màn; gắn sau Stack để điều hướng đã sẵn sàng. */
function MoTuThongBao() {
  useMoTuThongBao();
  return null;
}

function Gate() {
  const { ready } = useStore();
  if (!ready) return null;
  return (
    <>
      {/* App dùng nền sáng; màn tối (bàn thờ, Phật đường) tự đổi chữ thanh trạng thái sang sáng */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
      <MoTuThongBao />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        {/* tài khoản (hồ sơ) chỉ dùng cho Làm rõ ảnh (AI); chưa cấu hình Supabase thì không làm gì */}
        <TaiKhoanProvider>
          <Gate />
        </TaiKhoanProvider>
      </StoreProvider>
      {/* bản web: hộp thoại của Alert.alert (react-native-web không tự hiện); điện thoại không vẽ gì */}
      <AlertHost />
    </SafeAreaProvider>
  );
}
