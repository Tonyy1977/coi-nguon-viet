import type { Temple } from './mock';

/**
 * Phòng chung (Khoa chốt 29/11/2026): ai cũng vào được, không cần kết nối chùa / nhà thờ nào. Vào từ hai nút ở trang chủ
 * (dưới ô giỗ): "Đi chùa online" mở Phật đường online, "Đi lễ online" mở Thánh đường online.
 * Phật đường online y như Phật đường của chùa (cùng màn, cùng Sen, mời bạn). Chưa có luồng phát 24/24 (nhúng link hay TikTok
 * tính sau) nên khung phát hiện ảnh Phật đường mẫu như các chùa mẫu; có link thì điền vào livestreamUrl.
 */
export const PHAT_DUONG_ONLINE: Temple = {
  id: 'online',
  name: 'Phật đường online',
  city: '',
  miles: 0,
  followers: 0,
  verified: true,
  tungGio: '20:00',
  tungKinh: 'pho-mon',
  livestreamUrl: null,
  phatDuongPhoto: 'mau',
  about: 'Phật đường chung của Cội Nguồn Việt: ai cũng vào tụng được, không cần kết nối chùa nào.',
};

/** Tên Thánh đường chung (màn src/app/thanh-duong.tsx). */
export const THANH_DUONG_ONLINE = 'Thánh đường online';

/** Đường dẫn của hai phòng chung (nút ở trang chủ, link mời). */
export const DUONG_ONLINE = {
  phatDuong: `/phong-tung?id=${PHAT_DUONG_ONLINE.id}`,
  thanhDuong: '/thanh-duong',
} as const;

/** Phật đường cần mở theo `id` trong đường dẫn: phòng chung, chùa có id đó, hoặc (id lạ) chùa đầu danh sách như trước. */
export function phatDuongCua(id: string | undefined, ds: Temple[]): Temple {
  if (id === PHAT_DUONG_ONLINE.id) return PHAT_DUONG_ONLINE;
  return ds.find((x) => x.id === id) ?? ds[0];
}
