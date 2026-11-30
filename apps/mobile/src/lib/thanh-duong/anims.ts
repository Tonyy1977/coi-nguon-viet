import { CHARS as KHUNG_PHAT_DUONG } from '@/lib/phat-duong/anims';
import type { Anim, AnimName as AnimPhatDuong, CharAnims as CharPhatDuong, CharKey, SitAnim } from '@/lib/phat-duong/anims';

export { AX, AY, CH, CW, STAND_H } from '@/lib/phat-duong/anims';
export type { Anim, CharKey, SitAnim, TurnAnim } from '@/lib/phat-duong/anims';

/**
 * Hoạt ảnh của Thánh đường online (chuyển từ bản thử Thanhduong3D). Khoa đang chờ thiết kế động tác cho nhà thờ, nên sáu nhân vật
 * dùng tạm khung đi, rẽ, ngồi của Phật đường (cùng bộ ảnh assets/anim, không tốn thêm dung lượng); cúi mình, quỳ, chấm nước thánh
 * làm tạm bằng hiệu ứng trong màn Thánh đường.
 * Có clip nhà thờ thì khai báo thêm ở đây (vd. `chi: { ...KHUNG_PHAT_DUONG.chi, cui: {...}, quyVao: {...} }`):
 * màn Thánh đường tự dùng clip khi có, không cần sửa đường đi.
 */
export type ClipNhaTho = 'cui' | 'quyVao' | 'quyNgoi' | 'ngoiDung' | 'nuocThanh';
/** Tên hoạt ảnh (đường đi dùng chung với Phật đường). Lạy / bái là động tác Phật đường: Actor của Thánh đường không gắn sẵn khung
 *  của hai clip này và màn Thánh đường không phát chúng. */
export type AnimName = AnimPhatDuong | ClipNhaTho;
export type CharAnims = CharPhatDuong & {
  /** cúi mình chào bàn thờ (theo lệ Việt Nam) */
  cui?: Anim;
  /** quay vào chỗ rồi quỳ: faceFrom = khung bắt đầu quay lên bàn thờ, sitFrom = khung đứng quay lưng, khung cuối = quỳ */
  quyVao?: SitAnim;
  /** quỳ lên ngồi */
  quyNgoi?: Anim;
  /** ngồi đứng lên */
  ngoiDung?: Anim;
  /** chấm nước thánh, làm dấu */
  nuocThanh?: Anim;
};
export const CHARS: Record<CharKey, CharAnims> = KHUNG_PHAT_DUONG;
