import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

/**
 * Lấy ảnh thờ: chọn từ thư viện hoặc chụp mới. Trả về địa chỉ ảnh tạm (chưa lưu), hoặc null khi bỏ ngang, không được dùng máy
 * ảnh hay lỗi (đã báo). Không dùng khung cắt của hệ máy (iPhone chỉ cắt vuông, web không có): ảnh đi tiếp qua màn Chỉnh ảnh
 * thờ (SuaAnh) để cắt đúng 3:4, xoay, nghiêng. Dùng chung cho hộp thêm / sửa ảnh thờ và nút Thay hình trên bàn thờ.
 */
export async function layAnh(camera: boolean): Promise<string | null> {
  try {
    if (camera) {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) {
        Alert.alert('Chưa cho dùng máy ảnh', 'Bạn có thể chọn ảnh từ thư viện thay thế.');
        return null;
      }
    }
    const opts = { mediaTypes: ['images' as const], allowsEditing: false, quality: 0.9 };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    return !r.canceled && r.assets[0] ? r.assets[0].uri : null;
  } catch {
    Alert.alert('Không lấy được ảnh', 'Bạn thử lại hoặc chọn ảnh khác.');
    return null;
  }
}
