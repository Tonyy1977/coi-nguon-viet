import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { Btn } from '@/components/ui';
import { sb } from '@/lib/taiKhoan/client';
import { layTrangVe, taoPhienTuUrl } from '@/lib/taiKhoan/dangNhap';
import { light } from '@/lib/theme';

/**
 * Quay về sau khi đăng nhập bằng Apple / Google.
 * - Bản web: trang tải lại ở /dang-nhap?code=...; supabase-js tự đổi mã lấy phiên lúc khởi động, ở đây chờ phiên rồi mở lại
 *   trang đang dở (vd. /ban-tho?lamRo=... để làm tiếp Làm rõ ảnh).
 * - Điện thoại: trình duyệt đăng nhập trong app đã tự lấy phiên; Android có lúc vẫn mở thêm màn này qua đường dẫn coinguon://,
 *   thì đổi mã nếu còn cần rồi quay lại màn trước.
 */
export default function DangNhap() {
  const p = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const [loi, setLoi] = useState<string | null>(null);

  useEffect(() => {
    let song = true;
    const veTiep = () => {
      if (Platform.OS !== 'web' && router.canGoBack()) router.back();
      else router.replace(layTrangVe() ?? '/');
    };
    (async () => {
      const s = sb();
      if (!s) return veTiep();
      if (p.error || p.error_description) {
        // người dùng bấm Huỷ ở trang Apple / Google: quay lại như cũ
        return veTiep();
      }
      try {
        const { data } = await s.auth.getSession();
        if (!data.session && p.code && Platform.OS !== 'web') await taoPhienTuUrl(`dang-nhap?code=${encodeURIComponent(p.code)}`);
        const { data: lai } = await s.auth.getSession();
        if (!lai.session) throw new Error('khong_co_phien');
        if (song) veTiep();
      } catch {
        if (song) {
          setLoi(
            Platform.OS === 'web'
              ? 'Chưa đăng nhập được. Nếu bạn mở app từ màn hình chính của iPhone, thử lại bằng email nhé.'
              : 'Chưa đăng nhập được. Bạn thử lại nhé.',
          );
        }
      }
    })();
    return () => {
      song = false;
    };
  }, [p.code, p.error, p.error_description]);

  return (
    <View style={{ flex: 1, backgroundColor: light.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }}>
      {loi ? (
        <>
          <Text style={{ color: light.ink, fontSize: 16, lineHeight: 24, textAlign: 'center' }}>{loi}</Text>
          <Btn title="Quay lại" onPress={() => router.replace(layTrangVe() ?? '/')} style={{ alignSelf: 'stretch' }} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={light.accent} />
          <Text style={{ color: light.soft, fontSize: 15 }}>Đang đăng nhập…</Text>
        </>
      )}
    </View>
  );
}
