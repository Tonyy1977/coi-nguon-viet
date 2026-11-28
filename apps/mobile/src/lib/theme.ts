export const light = {
  bg: '#FAF5EA',
  card: '#FFFDF7',
  ink: '#2B2118',
  soft: '#6B5B4B',
  accent: '#B8862B',
  accentText: '#8A6218',
  hairline: '#E4D9C2',
  chip: '#F0E6CF',
  chipText: '#5B4310',
  danger: '#8E3B2E',
  ok: '#5E7A5A',
  onAccent: '#1C1712',
  field: '#FFFDF7',
  fieldBorder: '#D8C79F',
  disabledBg: '#E8DEC6',
  disabledText: '#7A6A52',
  circle: '#EADFC8',
};

export const dark = {
  bg: '#1C1712',
  surface: '#241C14',
  surface2: '#2A231B',
  ink: '#EFE6D2',
  soft: '#B5A78F',
  accent: '#D4A647',
  red: '#8E3B2E',
  hairline: '#3A2F23',
  cushion: '#7A6347',
  cushionEdge: '#A38B6B',
  onAccent: '#1C1712',
};

export type Theme = typeof light;

/** Màu của trang chủ và thanh tab Cội Nguồn Việt (lấy theo ảnh thiết kế). */
export const coi = {
  card: '#FFF9F1',
  /** viền sáng quanh thẻ, như ảnh mẫu */
  rim: 'rgba(255,255,255,0.9)',
  ink: '#2A160C',
  soft: '#6A4E3C',
  /** cam của biểu tượng */
  orange: '#D2740A',
  /** nâu cam của biểu tượng nét (sách, tab chưa chọn) */
  rust: '#A8460D',
  /** "Xem tất cả" và mũi tên */
  link: '#9E2A10',
  line: 'rgba(142,48,24,0.5)',
  hair: 'rgba(120,72,40,0.13)',
  tabText: '#5B2410',
  /** nền ô tab đang chọn */
  pill: '#FCEDC4',
  gioText: '#FBE9CF',
  gioSoft: '#F1D3AC',
  shadow: '#7A4A1E',
  /** màu trời ở mép trên ảnh tiêu đề, dùng tô vùng thanh trạng thái */
  sky: '#FEF5EC',
};

export const font = {
  body: undefined as string | undefined,
  serif: 'serif',
};

export const radius = { card: 16, button: 14, field: 12 };

/** Nhân vật của mình: thanh niên Anh / Chị, trung niên Chú / Cô, già Ông / Bà (cùng 6 nhân vật trong Phật đường). */
export type XungHo = 'anh' | 'chi' | 'chu' | 'co' | 'ong' | 'ba';
/** Thứ tự hiện thành lưới 3 cột: hàng trên nam (Anh, Chú, Ông), hàng dưới nữ (Chị, Cô, Bà). */
export const XUNG_HO: { key: XungHo; label: string }[] = [
  { key: 'anh', label: 'Anh' },
  { key: 'chu', label: 'Chú' },
  { key: 'ong', label: 'Ông' },
  { key: 'chi', label: 'Chị' },
  { key: 'co', label: 'Cô' },
  { key: 'ba', label: 'Bà' },
];
