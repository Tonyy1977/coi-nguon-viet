/**
 * Bộ "skin" bàn thờ 2.5D. Mọi vị trí là TỈ LỆ (0..1) trên ảnh, nên khi có ảnh mới chỉ cần thay file
 * trong assets/ban-tho và chỉnh các con số ở đây.
 *
 * Tầng Phật: ảnh vuông 1254x1254, nối dài mỗi bên 300px (tổng 1854x1254) để phủ kín tầng.
 * Tọa độ x của điểm neo trên ảnh nối dài: x' = (x + 300) / 1854.
 * Tầng gia tiên: dải bàn trong suốt 1280x427 đặt sát đáy, trên nền gỗ tối.
 */
import type { TuongId } from './banTho';
import type { TonGiao } from './tonGiao';

const px = (x: number) => (x + 300) / 1854;
const py = (y: number) => y / 1254;

export interface TopSkin {
  img: number;
  /** tâm và bán kính hào quang (chỉ dùng khi vị thờ có hào quang) */
  halo: { x: number; y: number; r: number };
  /** đèn: vị trí, bán kính quầng sáng; `soft` = quầng mềm (đèn lồng đỏ), còn lại = quầng + tia (đèn lồng vàng) */
  lamps: { x: number; y: number }[];
  lampR: number;
  lampSoft?: boolean;
  /** miệng lư / bát hương: app vẽ 3 nén hương và khói từ đây */
  censer: { x: number; y: number; len: number; spread: number };
  /** tim nến (Công giáo); app vẽ ngọn lửa ngay trên tim, cao `flame` */
  candles: { x: number; y: number }[];
  flame: number;
}

/** Bố cục chung của khám Quan Âm (và các ảnh tạm dựng từ đó). */
const KHAM: Omit<TopSkin, 'img'> = {
  halo: { x: px(627), y: py(255), r: 240 / 1254 },
  lamps: [{ x: px(90), y: py(310) }, { x: px(1162), y: py(310) }],
  lampR: 60 / 1254,
  censer: { x: px(629), y: py(1046), len: 170 / 1254, spread: 30 / 1254 },
  candles: [{ x: px(459), y: py(886) }, { x: px(794), y: py(886) }],
  flame: 72 / 1254,
};

/**
 * Ảnh tầng trên theo vị thờ (đều 1854x1254 sau khi nối hai bên).
 * Chúa, Đức Mẹ: ảnh TẠM dựng lại từ khám Quan Âm (~/looks/ban_tho_tam.py), chờ Khoa thiết kế.
 * Ngũ tự: ảnh Khoa thiết kế (bài vị "Ngũ Vị Gia Thần", bát hương sứ, hai đèn lồng đỏ), nối hai bên và làm nhoè 4 mép
 * (~/looks/ngutu_asset.py).
 */
export const TOP_SKIN: Record<TuongId, TopSkin> = {
  'thich-ca': { ...KHAM, img: require('../../assets/ban-tho/top_thichca.webp') },
  'quan-am': { ...KHAM, img: require('../../assets/ban-tho/top_quanam.webp') },
  chua: { ...KHAM, img: require('../../assets/ban-tho/top_chua.webp') },
  'duc-me': { ...KHAM, img: require('../../assets/ban-tho/top_ducme.webp') },
  'ngu-tu': {
    ...KHAM,
    img: require('../../assets/ban-tho/top_ngutu.webp'),
    lamps: [{ x: px(433), y: py(830) }, { x: px(819), y: py(830) }],
    lampR: 86 / 1254,
    lampSoft: true,
    // nén hương ngắn hơn một chút để không che chữ trên bài vị
    censer: { x: px(627), y: py(894), len: 150 / 1254, spread: 34 / 1254 },
  },
};

export const TOP = { ratio: 1854 / 1254 };

/** Tầng gia tiên: nền gỗ tối chung, dải bàn (PNG trong suốt 1280x427) đặt sát đáy. */
export const BOTTOM = {
  bg: require('../../assets/ban-tho/bg_tien.webp') as number,
  ratio: 427 / 1280,
};

/**
 * Dải bàn gia tiên theo tôn giáo. Toạ độ là tỉ lệ trên dải 1280x427: x / 1280, y / 427; độ dài, bán kính / 1280.
 * - phat: dải cũ (lư hương vàng, đèn hoa sen, hoa sen)
 * - khong: đồ sứ như bàn thờ Ngũ tự (bình hoa, đèn lồng đỏ, bát hương sứ, chén, mâm quả)
 * - cong: hoa trắng, hai cây nến, bát hương sứ (thắp cả nến và hương)
 * Dải khong và cong hiện là bản TẠM dựng từ ảnh Ngũ tự (~/looks/gia_tien_strips.py), chờ Khoa thiết kế.
 * Khung mẫu để thiết kế: design/mau-day-ban-gia-tien.png (xem README).
 */
export interface BottomSkin {
  strip: number;
  /** mép sau mặt bàn: chân ảnh thờ đặt ngay trên đường này */
  shelfY: number;
  /** miệng bát hương / lư hương: app vẽ 3 nén hương và khói */
  censer?: { x: number; y: number; len: number; spread: number };
  /** tim nến: app vẽ ngọn lửa cao `flame` */
  candles?: { x: number; y: number }[];
  flame?: number;
  /** đèn: 'sen' = đèn hoa sen (quầng hồng + tia), 'long-do' = đèn lồng đỏ (quầng mềm) */
  lamps: { x: number; y: number }[];
  lampR: number;
  lampStyle: 'sen' | 'long-do' | 'none';
}

const BAT_HUONG_SU = { x: 640 / 1280, y: 223 / 427, len: 140 / 1280, spread: 28 / 1280 };

export const BOTTOM_SKIN: Record<TonGiao, BottomSkin> = {
  phat: {
    strip: require('../../assets/ban-tho/ban_tien.webp'),
    shelfY: 338 / 427,
    censer: { x: 640 / 1280, y: 260 / 427, len: 160 / 1280, spread: 28 / 1280 },
    lamps: [{ x: 340 / 1280, y: 240 / 427 }, { x: 940 / 1280, y: 240 / 427 }],
    lampR: 55 / 1280,
    lampStyle: 'sen',
  },
  khong: {
    strip: require('../../assets/ban-tho/ban_tien_khong.webp'),
    shelfY: 338 / 427,
    censer: BAT_HUONG_SU,
    lamps: [{ x: 340 / 1280, y: 268 / 427 }, { x: 940 / 1280, y: 268 / 427 }],
    lampR: 42 / 1280,
    lampStyle: 'long-do',
  },
  cong: {
    strip: require('../../assets/ban-tho/ban_tien_cong.webp'),
    shelfY: 338 / 427,
    censer: BAT_HUONG_SU,
    candles: [{ x: 340 / 1280, y: 196 / 427 }, { x: 940 / 1280, y: 196 / 427 }],
    flame: 34 / 1280,
    lamps: [],
    lampR: 0,
    lampStyle: 'none',
  },
};
