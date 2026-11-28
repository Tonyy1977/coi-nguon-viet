import { useWindowDimensions } from 'react-native';

/** Cỡ chữ người dùng chọn trong cài đặt máy (1 = mặc định). Trang chủ và thanh tab dùng để tự tính cỡ chữ. */
export function useFontScale(): number {
  return useWindowDimensions().fontScale || 1;
}
