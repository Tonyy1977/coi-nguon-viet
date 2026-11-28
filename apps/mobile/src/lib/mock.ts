
/** Toàn bộ dữ liệu trong file này là DỮ LIỆU MẪU. Thay bằng Supabase sau. */

export interface Temple {
  id: string;
  name: string;
  city: string;
  miles: number;
  followers: number;
  verified: boolean;
  /** Giờ tụng online hằng đêm theo giờ của chùa (giờ:phút) */
  tungGio: string;
  tungKinh: string;
  livestreamUrl: string | null;
  /** Hình Phật đường thật của chùa (chùa tự đăng). 'mau' = ảnh mẫu tự vẽ trong app (chỉ dùng cho dữ liệu mẫu, không phải chùa thật), còn lại là địa chỉ ảnh. */
  phatDuongPhoto: string | null;
  about: string;
}

export const TEMPLES: Temple[] = [
  {
    id: 'an-lac',
    name: 'Chùa Demo An Lạc',
    city: 'Westminster, CA',
    miles: 2.1,
    followers: 128,
    verified: true,
    tungGio: '20:00',
    tungKinh: 'pho-mon',
    livestreamUrl: null,
    phatDuongPhoto: 'mau',
    about: 'Chùa mẫu để xem giao diện. Thông tin này không phải của chùa thật.',
  },
  {
    id: 'tu-bi',
    name: 'Chùa Demo Từ Bi',
    city: 'Garden Grove, CA',
    miles: 4.8,
    followers: 74,
    verified: true,
    tungGio: '19:30',
    tungKinh: 'pho-mon',
    livestreamUrl: null,
    phatDuongPhoto: 'mau',
    about: 'Chùa mẫu để xem giao diện. Thông tin này không phải của chùa thật.',
  },
  {
    id: 'giac-ngo',
    name: 'Chùa Demo Giác Ngộ',
    city: 'Santa Ana, CA',
    miles: 7.3,
    followers: 41,
    verified: true,
    tungGio: '20:30',
    tungKinh: 'pho-mon',
    livestreamUrl: null,
    phatDuongPhoto: null,
    about: 'Chùa mẫu để xem giao diện. Thông tin này không phải của chùa thật.',
  },
];

export interface Post {
  id: string;
  templeId: string;
  text: string;
  when: string;
}

export const POSTS: Post[] = [
  { id: 'p1', templeId: 'an-lac', text: 'Lễ rằm tháng 10, thứ Hai 23/11 lúc 10:00 sáng', when: '2 giờ trước' },
  { id: 'p2', templeId: 'tu-bi', text: 'Khóa tu một ngày, Chủ nhật 29/11', when: 'Hôm qua' },
  { id: 'p3', templeId: 'giac-ngo', text: 'Thông báo lịch tụng kinh tuần này', when: '2 ngày trước' },
];

export interface KinhPage {
  title?: string;
  text: string;
}

export interface Kinh {
  id: string;
  title: string;
  /** Nội dung dưới đây là CHỮ GIỮ CHỖ, không phải kinh thật. */
  pages: KinhPage[];
}

const filler = (n: number) =>
  `Đây là đoạn chữ giữ chỗ số ${n}. Nội dung kinh thật cần được chùa cung cấp hoặc dùng bản đã hết bản quyền. ` +
  'Đoạn này chỉ để xem bố cục, cỡ chữ và cách lật trang.';

export const KINH: Kinh[] = [
  {
    id: 'pho-mon',
    title: 'Kinh Phổ Môn',
    pages: Array.from({ length: 14 }, (_, i) => ({
      title: i === 0 ? 'Kinh Phổ Môn' : undefined,
      text: `${filler(i * 2 + 1)}\n\n${filler(i * 2 + 2)}`,
    })),
  },
  {
    id: 'a-di-da',
    title: 'Kinh A Di Đà',
    pages: Array.from({ length: 10 }, (_, i) => ({
      title: i === 0 ? 'Kinh A Di Đà' : undefined,
      text: `${filler(i * 2 + 1)}\n\n${filler(i * 2 + 2)}`,
    })),
  },
];


export const SEATS_PER_SEN = 32; // 4 hàng x 8 chỗ
export const SEN_COUNT = 3;
