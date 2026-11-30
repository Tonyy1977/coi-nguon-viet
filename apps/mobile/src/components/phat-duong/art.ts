import { PixelRatio } from 'react-native';

/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Giao diện sảnh (mẫu 3 đã chốt): sàn gỗ sồi sáng, thảm đỏ rượu vang chỉ champagne, nệm lạy thêu sen, bồ đoàn vàng nghệ.
 * Ảnh vẽ sẵn trong assets/hall (@2x/@3x cho nét sắc). Thảm thì nền + bóng là một dải ảnh kéo dài, hai chỉ viền là View cho sắc nét.
 */
export const HALL_IMG = {
  floor: require('../../../assets/hall/floor.jpg') as number, // vân gỗ (chưa có ánh sáng), nối tiếp theo chiều dọc
  light: require('../../../assets/hall/light.png') as number, // ánh đèn bàn thờ + vệt sáng giữa + hai bên tối nhẹ, mịn nên kéo giãn được
  carpet: require('../../../assets/hall/carpet.png') as number, // mặt cắt ngang thảm: bóng hai bên + nền đỏ đổ sáng
  mat: require('../../../assets/hall/mat.png') as number,
  cushion: require('../../../assets/hall/cushion.png') as number,
  mine: require('../../../assets/hall/mine.png') as number, // vòng vàng quanh chỗ của mình
  kinh: require('../../../assets/hall/kinh.png') as number, // cuốn kinh đặt trên nệm: chỗ có người giữ (đang lên lạy, sắp về)
  shadow: require('../../../assets/hall/shadow.png') as number, // bóng chân người đang đi
  // trang trí phía trên sảnh (bậc thềm phát sáng, đèn lồng, chậu sen) do Khoa thiết kế; mép trên mờ vào nền tối, mép dưới mờ vào sàn gỗ
  decor: require('../../../assets/hall/decor.webp') as number,
  // đỉnh hương đồng hai quai rồng, ba chân sư tử do Khoa gửi (30/11/2026); nền trong, có bóng đổ (looks/dinh_huong.py)
  dinh: require('../../../assets/hall/dinh.webp') as number,
};
/* eslint-enable @typescript-eslint/no-require-imports */

export const FLOOR_W = 480, FLOOR_H = 768; // kích thước ảnh vân gỗ (điểm)
export const FLOOR_BG = '#8F7051'; // màu nền dự phòng trùng màu sàn (trước khi ảnh hiện)
export const LIGHT_H = 428, LIGHT_EXT = 320; // ánh sáng vẽ cho sảnh rộng 390 cao 428 tính từ mép trên nệm lạy (kéo theo bề ngang), phủ thêm 320 trên và dưới
/** Thảm lối giữa (looks/carpet3d.py), chia 3 làn: hẹp hơn ở đầu giáp thảm lạy (82), rộng hơn 10% ở cửa (90,2) cho có chiều sâu;
 *  bóng hai bên và chỉ viền champagne vẽ sẵn trong ảnh (rộng 99). Ảnh bắt đầu dưới thảm lạy (oy + top), kéo giãn dọc tới cửa.
 *  Người đi vẫn theo làn thẳng như cũ. */
export const CARPET = { w: 99, top: 40, wTop: 82, wBot: 90.2 };
/** Thảm lạy 5 chỗ (looks/mat3d.py), nằm trên sàn có chiều sâu: ảnh rộng 274 cao 64; mép ngoài dài 250 từ x = 12, mép trong ngắn
 *  hơn 10%; mặt thảm từ y = 10, mép dưới mặt trước (chạm sàn) ở y = 50; mỗi chỗ lạy cách nhau 46. */
export const MAT_IMG = { w: 274, h: 64 };
export const CHAMP = '#D8C08E'; // vàng champagne của chỉ viền
export const HAIR = Math.max(1, Math.round(0.7 * PixelRatio.get())) / PixelRatio.get(); // chỉ viền ~0.7pt, tròn theo điểm ảnh
/**
 * Đỉnh hương giữa sảnh, đặt theo hình mẫu Khoa gửi 30/11/2026: giữa lối, chân đứng trên nửa trong thảm lạy, thân che chân bậc
 * thềm, đầu rồng cao hơn bậc trên cùng. Ảnh rộng 100,6 cao 81,7 (điểm thiết kế; thân từ đầu rồng trái tới đầu rồng phải rộng 100);
 * chân trước chạm sàn ở (ax, footY) trong ảnh, đặt ở oy + dy (mép trong thảm lạy ở oy + 10); gốc nén hương giữa miệng đỉnh ở
 * (ax, mouthY), sát mép trong vành trước. Nén hương dài len, cách nhau spread.
 */
export const DINH = { w: 100.6, h: 81.7, ax: 50.1, footY: 79.5, mouthY: 16.7, dy: 27, len: 34, spread: 4.5 };
/** Ảnh bồ đoàn; chỗ đặt chân cách mép trên ảnh 13 (mặt nệm từ chân - 7 tới chân + 6, thành nệm tới chân + 10). */
export const CUSH = { w: 52, h: 31, dy: 13 };
/** Vòng đánh dấu chỗ ngồi (tâm thấp hơn chỗ đặt chân 1.5). */
export const RING = { w: 50, h: 28, dy: 14 - 1.5 };
/** Cuốn kinh trên nệm (looks/kinh_book.py): ảnh 27 x 13; giữa đáy sách ở (13.15, 7.72) trong ảnh, đặt ngay sau chỗ đặt chân 1 điểm. */
export const KINH = { w: 27, h: 13, ax: 13.15, ay: 7.72, dy: 1 };
