import { KINH, POSTS, TEMPLES } from './mock';

export type LoaiThongBao = 'chua' | 'toc-ho' | 'van-hoa';

export interface ThongBao {
  id: string;
  loai: LoaiThongBao;
  tieuDe: string;
  moTa: string;
  khi: string;
  /** Thông báo của chùa: mở trang chùa này */
  templeId?: string;
  /** Chùa sắp tụng / đang tụng kinh: bấm vào thẳng Phật đường của chùa đó để xem trực tiếp (không qua trang chùa) */
  vaoPhatDuong?: boolean;
}

/** Dữ liệu mẫu theo ảnh thiết kế trang chủ (bài p1 của chùa An Lạc viết lại cho đủ ý). */
export const THONG_BAO_MAU: ThongBao[] = [
  {
    id: 'tb-an-lac',
    loai: 'chua',
    templeId: 'an-lac',
    tieuDe: 'Lễ rằm tháng 10 tại chùa An Lạc',
    moTa: 'Thứ Hai, 23/11 lúc 10:00 sáng. Kính mời gia đình và bà con cùng tham dự.',
    khi: '2 giờ trước',
  },
  {
    id: 'tb-ho-nguyen',
    loai: 'toc-ho',
    tieuDe: 'Họ Nguyễn – Họp mặt cuối năm',
    moTa: 'Chủ Nhật, 29/11 tại nhà thờ họ. Thông báo đến toàn thể con cháu trong họ.',
    khi: 'Hôm qua',
  },
  {
    id: 'tb-hoi-an',
    loai: 'van-hoa',
    tieuDe: 'Chương trình Văn hoá Hội An',
    moTa: 'Tuần lễ Di sản (20–27/11) với nhiều hoạt động văn hoá, ẩm thực và trình diễn dân gian.',
    khi: '3 ngày trước',
  },
];

/** Tất cả thông báo: bài mẫu, rồi bài của các chùa đã kết nối (bỏ bài đã có trong mẫu). */
export function tatCaThongBao(follows: string[]): ThongBao[] {
  const tuChua: ThongBao[] = POSTS.filter((p) => follows.includes(p.templeId) && p.id !== 'p1').map((p) => ({
    id: p.id,
    loai: 'chua',
    templeId: p.templeId,
    tieuDe: TEMPLES.find((t) => t.id === p.templeId)?.name ?? 'Chùa',
    moTa: p.text,
    khi: p.when,
  }));
  return [...THONG_BAO_MAU, ...tuChua];
}

/** Báo "sắp tụng" từ 15 phút trước giờ tụng (như nhắc tụng kinh), "đang tụng" tới 1 tiếng sau giờ bắt đầu. Giờ trên máy. */
export const TUNG_BAO_TRUOC = 15;
export const TUNG_KEO_DAI = 60;

/**
 * Chùa đã kết nối sắp tụng / đang tụng kinh lúc `now` (Khoa chốt 29/11/2026): bấm vào thẳng Phật đường của chùa đó để xem
 * trực tiếp. Bài đăng (ảnh) của chùa thì vẫn mở trang chùa.
 */
export function thongBaoTungKinh(follows: string[], now: Date): ThongBao[] {
  const phut = now.getHours() * 60 + now.getMinutes();
  const out: ThongBao[] = [];
  for (const t of TEMPLES.filter((x) => follows.includes(x.id))) {
    const [h, m] = t.tungGio.split(':').map(Number);
    const con = h * 60 + m - phut; // còn bao nhiêu phút tới giờ tụng (âm: đã bắt đầu)
    const kinh = KINH.find((k) => k.id === t.tungKinh)?.title ?? 'Kinh';
    const chung = { id: `tung-${t.id}`, loai: 'chua' as const, templeId: t.id, vaoPhatDuong: true };
    if (con > 0 && con <= TUNG_BAO_TRUOC) {
      out.push({ ...chung, tieuDe: `${t.name} sắp tụng kinh`, moTa: `${kinh} lúc ${t.tungGio}. Bấm để vào Phật đường.`, khi: `Còn ${con} phút` });
    } else if (con <= 0 && -con < TUNG_KEO_DAI) {
      out.push({ ...chung, tieuDe: `${t.name} đang tụng kinh`, moTa: `${kinh} từ ${t.tungGio}. Bấm để vào Phật đường xem trực tiếp.`, khi: 'Đang tụng' });
    }
  }
  return out;
}

/** Trang Thông báo lúc này: chùa sắp / đang tụng lên đầu, rồi các thông báo khác. */
export const thongBaoLucNay = (follows: string[], now = new Date()) => [...thongBaoTungKinh(follows, now), ...tatCaThongBao(follows)];
/** Trang chủ (Thông báo mới) lúc này: chùa sắp / đang tụng lên đầu, rồi thông báo mẫu theo ảnh thiết kế. */
export const thongBaoTrangChu = (follows: string[], now = new Date()) => [...thongBaoTungKinh(follows, now), ...THONG_BAO_MAU];
