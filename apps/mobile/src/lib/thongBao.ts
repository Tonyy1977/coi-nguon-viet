import { POSTS, TEMPLES } from './mock';

export type LoaiThongBao = 'chua' | 'toc-ho' | 'van-hoa';

export interface ThongBao {
  id: string;
  loai: LoaiThongBao;
  tieuDe: string;
  moTa: string;
  khi: string;
  /** Thông báo của chùa: mở trang chùa này */
  templeId?: string;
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

/** Tất cả thông báo: bài mẫu, rồi bài của các chùa đang theo dõi (bỏ bài đã có trong mẫu). */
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
