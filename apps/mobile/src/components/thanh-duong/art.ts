import { PixelRatio } from 'react-native';

/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Ảnh sảnh Thánh đường online (chuyển từ bản thử Thanhduong3D; BẢN TẠM vẽ bằng ~/looks/td_art.py, Khoa sẽ thiết kế lại):
 * sàn đá kem, thảm đỏ rượu vang chỉ champagne, ghế quỳ gỗ óc chó bục quỳ nhung đỏ, cung thánh (bậc đá, hai chân nến, hai bình hoa
 * trắng, đèn chầu đỏ), hai bình nước thánh ở cửa. Ánh sáng, vòng chỗ của mình, bóng chân dùng chung ảnh của Phật đường.
 */
export const HALL_IMG = {
  floor: require('../../../assets/thanh-duong/floor.jpg') as number, // ô đá 48 điểm, nối tiếp theo chiều dọc
  light: require('../../../assets/hall/light.png') as number, // ánh sáng ấm từ cung thánh + hai bên tối nhẹ (của Phật đường)
  carpet: require('../../../assets/thanh-duong/carpet.png') as number, // mặt cắt ngang thảm lối giữa
  pew: require('../../../assets/thanh-duong/pew.png') as number, // nửa hàng ghế (4 chỗ): tựa lưng, hai đầu ghế, bục quỳ
  bench: require('../../../assets/thanh-duong/bench.png') as number, // mặt ghế nhìn từ trên (sau lưng người ngồi)
  font: require('../../../assets/thanh-duong/font.png') as number, // bình nước thánh
  mine: require('../../../assets/hall/mine.png') as number, // vòng vàng: chỗ của mình
  shadow: require('../../../assets/hall/shadow.png') as number, // bóng chân người đang đi
  decor: require('../../../assets/thanh-duong/decor.webp') as number, // cung thánh phía trên sảnh, mép dưới mờ vào sàn
  /** Khung phát khi chưa có buổi lễ trực tiếp: bàn thờ Chúa Khoa thiết kế (top_chua + hai cây nến), cắt 16:9 */
  thanhLe: require('../../../assets/thanh-duong/thanh-le.webp') as number,
};
/* eslint-enable @typescript-eslint/no-require-imports */

export const FLOOR_W = 480, FLOOR_H = 768; // kích thước ảnh sàn (điểm)
export const FLOOR_BG = '#E4DACA'; // màu nền dự phòng trùng màu sàn
export const LIGHT_H = 428, LIGHT_EXT = 320; // ánh sáng vẽ cho sảnh rộng 390 cao 428 tính từ chân bậc, phủ thêm 320 trên và dưới
export const CARPET_W = 34.5, CARPET_SH = 4, CARPET_IN = 2.2; // thảm: rộng, bóng mỗi bên, chỉ viền cách mép
export const CHAMP = '#D8C08E'; // vàng champagne của chỉ viền
export const HAIR = Math.max(1, Math.round(0.7 * PixelRatio.get())) / PixelRatio.get();
/** Ảnh nửa hàng ghế (cỡ chuẩn 4 x 54): chân người ngồi ở dưới mép trên ảnh 26; hai đầu ghế mỗi bên 6. */
export const PEW = { w: 228, h: 37, foot: 26, end: 6 };
/** Mặt ghế: 216 x 8, từ trên chân người ngồi 22 tới 14. */
export const BENCH = { w: 216, h: 8, dy: 22 };
/** Bình nước thánh 30 x 36, chân đế ở mép dưới. */
export const FONT = { w: 30, h: 36 };
/** Vòng chỗ của mình, nằm trên mặt ghế (tâm cao hơn chân người ngồi 18). */
export const RING = { w: 46, h: 22, dy: 29 };
