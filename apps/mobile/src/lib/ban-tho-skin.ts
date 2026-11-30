/**
 * Bộ "skin" bàn thờ 2.5D. Mọi vị trí là TỈ LỆ (0..1) trên ảnh, nên khi có ảnh mới chỉ cần thay file
 * trong assets/ban-tho và chỉnh các con số ở đây.
 *
 * Tầng Phật: ảnh vuông 1254x1254, nối dài mỗi bên 300px (tổng 1854x1254) để phủ kín tầng.
 * Tọa độ x của điểm neo trên ảnh nối dài: x' = (x + 300) / 1854.
 * Tầng gia tiên: dải bàn trong suốt 1280x427 đặt sát đáy, trên nền gỗ tối.
 */
import { BAN_RIENG_TOA_DO, type BanRieng, type BanRiengToaDo, type TuongId } from './banTho';
import type { TonGiao } from './tonGiao';

const px = (x: number) => (x + 300) / 1854;
const py = (y: number) => y / 1254;

/**
 * Một cây nến app tự vẽ (như nén hương): ảnh cây nến tách từ ảnh thiết kế, còn trong ảnh nền chỉ có chân nến.
 * x, y, w, h: hộp ảnh nến nguyên cây (tỉ lệ trên khung, như các điểm neo khác).
 * cap: phần đầu (vành + tim) tính từ đỉnh ảnh nến, tỉ lệ trên chiều cao nến: khi cháy, phần này tụt xuống theo;
 *      thân bên dưới là ống đều nên cắt bớt từ trên xuống được.
 * wick: chân ngọn lửa (giữa tim) tính từ đỉnh ảnh nến, tỉ lệ trên chiều cao nến.
 */
export interface Nen {
  img: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cap: number;
  wick: number;
}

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
  /** nến (Công giáo): app vẽ cây nến, cháy ngắn dần, ngọn lửa cao `flame` (tỉ lệ trên chiều cao khung) */
  nen?: Nen[];
  flame: number;
}

/** Bố cục chung của khám Quan Âm (và các ảnh tạm dựng từ đó). */
const KHAM: Omit<TopSkin, 'img'> = {
  halo: { x: px(627), y: py(255), r: 240 / 1254 },
  lamps: [{ x: px(90), y: py(310) }, { x: px(1162), y: py(310) }],
  lampR: 60 / 1254,
  censer: { x: px(629), y: py(1046), len: 170 / 1254, spread: 30 / 1254 },
  flame: 72 / 1254,
};

/**
 * Khám Công giáo (Chúa, Đức Mẹ: ảnh Khoa thiết kế 1199x1312, chung khung gỗ vòm, đèn treo, nến, bình hoa ly). Cắt bớt thân
 * bàn ở hàng 900 (còn tới dưới mép bàn như mẫu Phật), phóng cao 1254 rồi nối hai bên cho đủ 1854 (~/looks/cong_asset.py).
 * Toạ độ đo trên ảnh gốc, đổi sang tỉ lệ trên khổ 1854x1254. Thắp nến (không hương): `censer` không dùng.
 * Hai cây nến đã xoá khỏi ảnh (vẽ lại vách gỗ phía sau), tách thành ảnh riêng `nen_*.webp` để app vẽ và cho cháy ngắn dần.
 */
const KHAM_CONG: Omit<TopSkin, 'img' | 'halo'> = {
  lamps: [{ x: 0.1423, y: 0.3078 }, { x: 0.8547, y: 0.3078 }],
  lampR: 0.0644,
  censer: { x: 0.5, y: 0.93, len: 0.13, spread: 0.024 },
  flame: 0.04,
};

/**
 * Ảnh tầng trên theo vị thờ (đều 1854x1254 sau khi nối hai bên).
 * Chúa, Đức Mẹ: ảnh Khoa thiết kế (xem KHAM_CONG). Hào quang dịu: Đức Mẹ quanh vòng sao trên đầu, Chúa sau đầu và thanh ngang.
 * Ngũ tự: ảnh Khoa thiết kế (bài vị "Ngũ Vị Gia Thần", bát hương sứ, hai đèn lồng đỏ), nối hai bên và làm nhoè 4 mép
 * (~/looks/ngutu_asset.py).
 */
export const TOP_SKIN: Record<TuongId, TopSkin> = {
  'thich-ca': { ...KHAM, img: require('../../assets/ban-tho/top_thichca.webp') },
  'quan-am': { ...KHAM, img: require('../../assets/ban-tho/top_quanam.webp') },
  chua: {
    ...KHAM_CONG,
    img: require('../../assets/ban-tho/top_chua.webp'),
    halo: { x: 0.4985, y: 0.2667, r: 0.2333 },
    nen: [
      { img: require('../../assets/ban-tho/nen_chua_l.webp'), x: 0.3061, y: 0.6956, w: 0.0353, h: 0.1444, cap: 0.2923, wick: 0.0615 },
      { img: require('../../assets/ban-tho/nen_chua_r.webp'), x: 0.6586, y: 0.6956, w: 0.0346, h: 0.1444, cap: 0.2923, wick: 0.0615 },
    ],
  },
  'duc-me': {
    ...KHAM_CONG,
    img: require('../../assets/ban-tho/top_ducme.webp'),
    halo: { x: 0.4947, y: 0.1833, r: 0.1667 },
    nen: [
      { img: require('../../assets/ban-tho/nen_ducme_l.webp'), x: 0.3069, y: 0.6967, w: 0.0346, h: 0.1444, cap: 0.2846, wick: 0.0538 },
      { img: require('../../assets/ban-tho/nen_ducme_r.webp'), x: 0.6586, y: 0.6967, w: 0.0353, h: 0.1444, cap: 0.2846, wick: 0.0538 },
    ],
  },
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

/**
 * Bàn Thần Tài (miếu, tượng Thần Tài và Ông Địa) và bàn Ông Táo (bài vị Định Phúc Táo Quân trên kệ treo): ảnh Khoa thiết kế
 * 29/11/2026, nền trong suốt, cắt sát và làm sạch alpha bằng ~/looks/ban_than_tao.py. Cả bàn là một ảnh, đặt giữa tầng dưới trên
 * nền gian thờ, đáy sát hàng nút. Toạ độ theo tỉ lệ ảnh: x theo bề ngang, y theo bề cao; len, spread, lampR theo bề ngang.
 * Bát hương trống (app cắm hương); đèn kính đã sáng sẵn, app thêm quầng ấm thở chậm. Không có nến.
 */
export type BanRiengSkin = BanRiengToaDo & { img: number };

export const BAN_RIENG_SKIN: Record<BanRieng, BanRiengSkin> = {
  'than-tai': { img: require('../../assets/ban-tho/ban_than_tai.webp'), ...BAN_RIENG_TOA_DO['than-tai'] },
  'ong-tao': { img: require('../../assets/ban-tho/ban_ong_tao.webp'), ...BAN_RIENG_TOA_DO['ong-tao'] },
};

/** Tầng gia tiên: nền gỗ tối chung, dải bàn (PNG trong suốt) đặt sát đáy. Dải chuẩn 1280x427 (cỡ ảnh thờ tính theo dải chuẩn);
 * dải nào cao hơn thì ghi `ratio` riêng trong BOTTOM_SKIN. */
export const BOTTOM = {
  bg: require('../../assets/ban-tho/bg_tien.webp') as number,
  ratio: 427 / 1280,
};

/**
 * Dải bàn gia tiên theo tôn giáo. Toạ độ là tỉ lệ trên dải (x / rộng, y / cao); độ dài, bán kính / rộng.
 * - phat: ảnh Khoa thiết kế (28/11/2026; hai bình sứ cắm sen, hai đèn hoa sen trên chân đồng, hai chén trà, bát hương sứ
 *   xanh vẽ hoa sen), 1536x1024 cắt từ trên ngọn sen tới hết gờ mặt bàn như dải Công giáo, quầng đèn vẽ sẵn bị vỡ ô nên làm mịn
 *   lại (~/looks/phat_asset.py). Dải cao hơn dải chuẩn một chút (470/1280); ảnh thờ vẫn giữ cỡ chuẩn.
 * - khong: ảnh Khoa thiết kế (bản 4, 29/11/2026; án thư, hai đèn lồng đỏ cột rồng ở hai đầu bàn, bình sứ hoa lam cắm cúc
 *   vàng, ly trắng, lan vàng (bình hạ thấp), hai chén có nắp, bát hương sứ rồng cỡ như các bàn khác, mâm ngũ quả sứ). Cắt tới hết
 *   gờ mặt bàn, bỏ diềm chạm và chân bàn như các dải khác (~/looks/khong_asset.py); dải 497/1280, ảnh thờ giữ cỡ chuẩn.
 * - cong: ảnh Khoa thiết kế (ly trắng trong bình sứ xanh, hai nến trên chân đồng, bát sứ có thánh giá), 1536x1024 cắt từ trên
 *   ngọn hoa tới hết gờ mặt bàn, bỏ thân tủ (~/looks/cong_asset.py); thắp cả nến và hương. Hoa cao nên dải cao hơn (528/1280).
 *   Hai cây nến đã bỏ khỏi dải (sau nến là nền trong suốt), app vẽ từ ảnh `nen_tien_*.webp` và cho cháy ngắn dần.
 * Khung mẫu để thiết kế: design/mau-day-ban-gia-tien.png (xem README).
 */
export interface BottomSkin {
  strip: number;
  /** cao / rộng của dải nếu khác dải chuẩn 427/1280 */
  ratio?: number;
  /** mép sau mặt bàn: chân ảnh thờ đặt ngay trên đường này */
  shelfY: number;
  /** miệng bát hương / lư hương: app vẽ 3 nén hương và khói */
  censer?: { x: number; y: number; len: number; spread: number };
  /** nến app vẽ (cháy ngắn dần), ngọn lửa cao `flame` (tỉ lệ trên bề ngang dải) */
  nen?: Nen[];
  flame?: number;
  /** đèn: 'sen' = đèn hoa sen (ảnh đã có quầng; app thêm quầng ấm thở chậm phía sau dải), 'long-do' = đèn lồng đỏ (quầng mềm) */
  lamps: { x: number; y: number }[];
  lampR: number;
  lampStyle: 'sen' | 'long-do' | 'none';
}

export const BOTTOM_SKIN: Record<TonGiao, BottomSkin> = {
  phat: {
    strip: require('../../assets/ban-tho/ban_tien.webp'),
    ratio: 470 / 1280,
    shelfY: 0.7855,
    censer: { x: 0.5, y: 0.5337, len: 0.1107, spread: 0.0221 },
    lamps: [{ x: 0.2712, y: 0.5724 }, { x: 0.7311, y: 0.5734 }],
    lampR: 0.095,
    lampStyle: 'sen',
  },
  khong: {
    strip: require('../../assets/ban-tho/ban_tien_khong.webp'),
    ratio: 497 / 1280,
    shelfY: 0.7184,
    censer: { x: 0.4825, y: 0.5849, len: 170 / 1536, spread: 34 / 1536 },
    lamps: [{ x: 0.0857, y: 0.5254 }, { x: 0.9324, y: 0.5261 }],
    lampR: 0.031,
    lampStyle: 'long-do',
  },
  cong: {
    strip: require('../../assets/ban-tho/ban_tien_cong.webp'),
    ratio: 528 / 1280,
    shelfY: 0.831,
    censer: { x: 0.4987, y: 0.5893, len: 0.1107, spread: 0.0221 },
    nen: [
      { img: require('../../assets/ban-tho/nen_tien_l.webp'), x: 0.2702, y: 0.3807, w: 0.0553, h: 0.3002, cap: 0.2105, wick: 0.0526 },
      { img: require('../../assets/ban-tho/nen_tien_r.webp'), x: 0.6751, y: 0.3807, w: 0.0553, h: 0.3002, cap: 0.2105, wick: 0.0526 },
    ],
    flame: 0.0299,
    lamps: [],
    lampR: 0,
    lampStyle: 'none',
  },
};
