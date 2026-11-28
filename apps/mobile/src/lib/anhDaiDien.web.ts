import { thuNho } from './anh.web';

/**
 * BẢN WEB: ảnh chọn từ trình duyệt là cả tấm ảnh gốc (vài MB) nằm ngay trong dữ liệu của app; để vậy thì bộ nhớ trình
 * duyệt (chừng 5 MB) đầy, app không lưu được gì nữa. Thu nhỏ còn cạnh dài 320 (ảnh đại diện chỉ hiện nhỏ).
 * Không thu nhỏ được thì báo lỗi (không thêm ảnh) chứ không cất ảnh gốc.
 */
export function anhDaiDien(uri: string): Promise<string> {
  return thuNho(uri, 320);
}
