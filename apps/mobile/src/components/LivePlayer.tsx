import { useIsFocused } from 'expo-router';
import { Image, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { YouTubeFrame } from '@/components/YouTubeFrame';
import { dark } from '@/lib/theme';

// Ảnh mẫu tự vẽ cho dữ liệu mẫu, không phải Phật đường của chùa nào thật.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SAMPLE = require('../../assets/mau/phat-duong-mau.jpg') as number;

export function youtubeEmbed(url: string | null): string | null {
  if (!url) return null;
  const m = url.match(/youtube\.com\/(?:@[^/]+\/live|watch\?v=([\w-]+)|embed\/([\w-]+))|youtu\.be\/([\w-]+)/);
  if (!m) return null;
  const id = m[1] || m[2] || m[3];
  return id ? `https://www.youtube.com/embed/${id}?playsinline=1` : null;
}

/**
 * Khung phát trực tiếp của chùa. Chỉ phát khi màn hình đang được mở:
 * phòng tụng và trang kinh cùng dùng khung này, màn nằm dưới sẽ tự tắt để không bị hai tiếng chồng nhau.
 */
/** Khung trên cùng của Phật đường: phát trực tiếp nếu chùa có livestream, không thì hiện hình Phật đường của chùa. */
/** `width`: bề ngang khung (máy màn thấp thu nhỏ lại, vẫn 16:9, nằm giữa); bỏ trống thì đủ bề ngang. */
export function LivePlayer({
  url,
  photo,
  compact,
  width,
  anh,
  nhanAnh,
}: {
  url: string | null;
  photo?: string | null;
  compact?: boolean;
  width?: number;
  /** ảnh có sẵn trong app khi chưa có buổi trực tiếp (vd. Thánh đường online: bàn thờ Chúa); đứng trước `photo` */
  anh?: number;
  /** mô tả ảnh `anh` cho trình đọc màn hình */
  nhanAnh?: string;
}) {
  const focused = useIsFocused();
  const embed = youtubeEmbed(url);
  return (
    <View
      style={{
        marginHorizontal: 16,
        aspectRatio: 16 / 9,
        ...(compact ? { width: '56%', alignSelf: 'center' as const } : null),
        ...(width !== undefined ? { width, alignSelf: 'center' as const, marginHorizontal: 0 } : null),
        borderRadius: 14,
        overflow: 'hidden',
        backgroundColor: dark.surface,
      }}
    >
      {embed ? (
        focused ? (
          <YouTubeFrame uri={embed} bg={dark.surface} />
        ) : null
      ) : anh ? (
        <Image source={anh} resizeMode="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={nhanAnh} />
      ) : photo ? (
        <Image source={photo === 'mau' ? SAMPLE : { uri: photo }} resizeMode="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel="Hình Phật đường của chùa" />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 }}>
          <Icon name="temple" size={compact ? 28 : 44} color={dark.accent} />
          <Text style={{ color: dark.soft, fontSize: compact ? 11 : 13, marginTop: 6, textAlign: 'center' }}>
            Chùa chưa đăng hình Phật đường.
          </Text>
        </View>
      )}
    </View>
  );
}
