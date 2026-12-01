import { sb } from '../taiKhoan/client';
import { docAnhGui, taiAnhXong } from './tep';
import { KHO, duongGoc, maViec, type LoaiViec, type TinhHinh, type ViecXem } from './thuan';

/**
 * Làm rõ ảnh (AI) qua hàng đợi trên Supabase. App không gọi thẳng máy sửa ảnh: gửi ảnh gốc vào kho tạm, tạo việc, rồi hỏi
 * trạng thái cho tới khi máy sửa ảnh (chương trình may-sua-anh trên máy Khoa) trả kết quả. Máy tắt thì việc nằm chờ.
 */
function canSb() {
  const s = sb();
  if (!s) throw new Error('chua_cau_hinh');
  return s;
}

/** Lượt còn lại, việc đang chờ, máy sửa ảnh có đang chạy không. */
export async function layTinhHinh(): Promise<TinhHinh> {
  const { data, error } = await canSb().rpc('tinh_hinh_sua_anh');
  if (error) throw error;
  return data as TinhHinh;
}

/**
 * Gửi ảnh đi làm rõ. `loai`: làm sáng (miễn phí) hay sửa bằng AI (tính lượt). `anhTho`: id ảnh thờ đã lưu (để lần sau mở app
 * gắn kết quả vào đúng ảnh), trống nếu ảnh chưa lưu. `baoToi`: địa chỉ nhận thông báo của máy này (bản web), để máy sửa ảnh
 * báo khi xong.
 */
export async function guiLamRo(uri: string, anhTho: string | null, baoToi: string | null, loai: LoaiViec): Promise<ViecXem> {
  const s = canSb();
  const { data: phien } = await s.auth.getSession();
  const uid = phien.session?.user.id;
  if (!uid) throw new Error('can_ho_so');
  const id = maViec();
  const anh = await docAnhGui(uri);
  const { error: e1 } = await s.storage.from(KHO).upload(duongGoc(uid, id), anh, { contentType: 'image/jpeg', upsert: false });
  if (e1) throw e1;
  const { error: e2 } = await s.rpc('tao_viec_sua_anh', { p_id: id, p_anh_tho: anhTho, p_bao_toi: baoToi, p_loai: loai });
  if (e2) throw e2;
  const v = await xemViec(id);
  if (!v) throw new Error('chua_co_viec');
  return v;
}

/** Trạng thái một việc của mình (null nếu không có / không phải của mình). */
export async function xemViec(id: string): Promise<ViecXem | null> {
  const { data, error } = await canSb().rpc('xem_viec_sua_anh', { p_id: id });
  if (error) throw error;
  return (data as ViecXem | null) ?? null;
}

/** Huỷ việc còn đang chờ (đang sửa thì không huỷ được). */
export async function huyViec(id: string): Promise<boolean> {
  const { data, error } = await canSb().rpc('huy_viec_sua_anh', { p_id: id });
  if (error) throw error;
  return data === true;
}

/** Vừa bật thông báo lúc đang chờ: gắn địa chỉ nhận vào việc để máy sửa ảnh báo khi xong. */
export async function baoKhiXong(id: string, baoToi: string): Promise<boolean> {
  const { data, error } = await canSb().rpc('bao_khi_xong_sua_anh', { p_id: id, p_bao_toi: baoToi });
  if (error) throw error;
  return data === true;
}

/** Tải ảnh đã làm rõ về máy (chưa thay vào ảnh thờ). Trả về uri trên máy / data URL (web). */
export async function taiKetQua(v: ViecXem): Promise<string> {
  if (!v.anh_xong) throw new Error('chua_xong');
  return taiAnhXong(canSb(), v.anh_xong, v.id);
}

/** Người dùng đã chọn (dùng ảnh mới hay giữ ảnh cũ): máy sửa ảnh xoá ảnh trong kho ở lần dọn tới. */
export async function daChonKetQua(id: string): Promise<void> {
  const { error } = await canSb().rpc('da_lay_anh_sua', { p_id: id });
  if (error) throw error;
}

/** Việc của mình chưa xong hẳn (đang chờ, đang sửa, đã xong mà chưa chọn): để mở bàn thờ là thấy, mở lại được. */
export async function viecChuaXong(): Promise<Pick<ViecXem, 'id' | 'loai' | 'trang_thai' | 'anh_tho' | 'anh_xong' | 'loi'>[]> {
  const { data, error } = await canSb()
    .from('viec_sua_anh')
    .select('id, loai, trang_thai, anh_tho, anh_xong, loi')
    .in('trang_thai', ['cho', 'dang_sua', 'xong'])
    .is('da_lay_luc', null)
    .is('da_don_luc', null)
    .order('tao_luc', { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []) as Pick<ViecXem, 'id' | 'loai' | 'trang_thai' | 'anh_tho' | 'anh_xong' | 'loi'>[];
}
