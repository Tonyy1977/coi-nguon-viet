import { Alert } from 'react-native';

/**
 * Bấm "Đã kết nối" thì hỏi trước khi huỷ (câu chữ theo mẫu Khoa, 29/11/2026). Bấm "Kết nối" thì kết nối ngay, không hỏi.
 * Dùng chung cho danh sách chùa ở tab Tôn giáo và trang chùa.
 */
export function hoiHuyKetNoi(huy: () => void) {
  Alert.alert('Hủy kết nối?', 'Bạn sẽ không còn nhận thông báo từ chùa này. Bạn có thể kết nối lại bất cứ lúc nào.', [
    { text: 'Giữ kết nối', style: 'cancel' },
    { text: 'Hủy kết nối', style: 'destructive', onPress: huy },
  ]);
}
