import { Image } from 'react-native';
import { XungHo } from '@/lib/theme';

/* eslint-disable @typescript-eslint/no-require-imports */
/** Ảnh nửa người cắt từ chính nhân vật 3D trong Phật đường (bản quay gốc độ phân giải cao), nền trong suốt. */
const PORTRAIT: Record<XungHo, number> = {
  anh: require('../../assets/avatar/anh.webp') as number,
  chi: require('../../assets/avatar/chi.webp') as number,
  chu: require('../../assets/avatar/chu.webp') as number,
  co: require('../../assets/avatar/co.webp') as number,
  ong: require('../../assets/avatar/ong.webp') as number,
  ba: require('../../assets/avatar/ba.webp') as number,
};
/* eslint-enable @typescript-eslint/no-require-imports */

interface Props {
  xungHo: XungHo;
  /** bề ngang (điểm); cao = size x 72 / 64. Đặt trong khung tròn có justifyContent: 'flex-end' để nửa người mọc từ đáy lên. */
  size?: number;
}

/** Hình đại diện: đúng nhân vật của mình trong Phật đường (áo gốc của nhân vật, không chọn màu riêng). */
export function Avatar({ xungHo, size = 64 }: Props) {
  return (
    <Image
      source={PORTRAIT[xungHo]}
      fadeDuration={0}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
      style={{ width: size, height: (size * 72) / 64 }}
    />
  );
}
