/**
 * Làm rõ ảnh (AI): phần thuần (không đụng mạng, máy). Kiểu dữ liệu trả về từ máy chủ (supabase/migrations/0003_sua_anh.sql),
 * câu hiện cho người dùng theo trạng thái việc, câu báo lỗi, mã việc. Thử được bằng vitest.
 */

/** Kho ảnh tạm trên Supabase Storage (riêng tư). */
export const KHO = 'sua-anh';
export const SO_LUOT_MIEN_PHI = 10;

export type TrangThaiViec = 'cho' | 'dang_sua' | 'xong' | 'loi' | 'huy';

/** tinh_hinh_sua_anh() */
export interface TinhHinh {
  tong: number;
  da_dung: number;
  dang_cho: number;
  con_lai: number;
  may_song: boolean;
}

/** xem_viec_sua_anh(id) */
export interface ViecXem {
  id: string;
  trang_thai: TrangThaiViec;
  anh_tho: string | null;
  anh_xong: string | null;
  loi: string | null;
  /** thứ tự trong hàng chờ, 0 khi đang sửa / đã xong */
  vi_tri: number;
  may_song: boolean;
}

/** Ảnh gốc gửi lên: <user>/<việc>/goc.jpg (quyền trên kho chỉ cho đúng dạng này). */
export const duongGoc = (uid: string, viec: string) => `${uid}/${viec}/goc.jpg`;

/** Mã việc (UUID v4). Có crypto.getRandomValues thì dùng, không thì Math.random (máy chủ từ chối mã trùng). */
export function maViec(rand?: (n: number) => Uint8Array): string {
  const b =
    rand?.(16) ??
    (() => {
      const g = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
      const a = new Uint8Array(16);
      if (g?.getRandomValues) return g.getRandomValues(a);
      for (let i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256);
      return a;
    })();
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * Câu hiện lúc đang chờ. `daLuu`: ảnh thờ đã lưu (đóng màn vẫn theo dõi được, mở bàn thờ là thấy kết quả);
 * ảnh chưa lưu thì phải chờ ngay tại màn này.
 */
export function cauCho(v: Pick<ViecXem, 'trang_thai' | 'vi_tri' | 'may_song'>, daLuu: boolean): { tieuDe: string; chiTiet: string } {
  const dong = daLuu ? 'Bạn có thể đóng màn này: xong rồi mở bàn thờ là thấy.' : 'Ảnh này chưa lưu, bạn chờ ở đây nhé.';
  if (v.trang_thai === 'dang_sua') return { tieuDe: 'Đang làm rõ ảnh…', chiTiet: `Thường chưa tới một phút. ${dong}` };
  if (!v.may_song) {
    return {
      tieuDe: 'Máy sửa ảnh đang nghỉ',
      chiTiet: daLuu ? 'Ảnh đã vào hàng chờ. Máy mở lại sẽ tự làm rõ, xong mở bàn thờ là thấy.' : 'Ảnh đã vào hàng chờ, máy mở lại sẽ tự làm rõ.',
    };
  }
  return { tieuDe: v.vi_tri <= 1 ? 'Sắp tới lượt ảnh của bạn' : `Đang xếp hàng: thứ ${v.vi_tri}`, chiTiet: dong };
}

/** Câu báo lỗi dễ hiểu (lỗi do hàm trên máy chủ, kho ảnh, hay mạng). */
export function loiLamRo(e: unknown): string {
  const err = (e ?? {}) as { message?: string; code?: string; statusCode?: string | number; status?: number; name?: string };
  const m = (err.message ?? '').toLowerCase();
  if (m.includes('het_luot')) return `Bạn đã dùng hết ${SO_LUOT_MIEN_PHI} lượt làm rõ ảnh miễn phí.`;
  if (m.includes('cho_nhieu')) return 'Bạn đang có 3 ảnh chờ làm rõ. Chờ xong rồi gửi tiếp nhé.';
  if (m.includes('can_ho_so')) return 'Cần tạo hồ sơ để dùng Làm rõ ảnh.';
  if (m.includes('chua_co_anh')) return 'Ảnh chưa gửi lên được. Bạn thử lại.';
  if (m.includes('payload too large') || m.includes('maximum allowed size') || String(err.statusCode) === '413') {
    return 'Ảnh quá lớn. Bạn chọn ảnh khác.';
  }
  if (m.includes('failed to fetch') || m.includes('network request failed') || m.includes('load failed') || m.includes('network')) {
    return 'Không kết nối được. Bạn kiểm tra mạng rồi thử lại.';
  }
  if (m.includes('jwt') || m.includes('not authorized') || err.status === 401) return 'Phiên đăng nhập đã hết. Bạn đăng nhập lại.';
  return 'Chưa làm rõ được ảnh. Bạn thử lại sau.';
}

/** Lỗi do máy sửa ảnh ghi (vd. "Máy sửa ảnh không xử lý được ảnh này"): đã là câu tiếng Việt thì hiện luôn. */
export function cauLoiViec(loi: string | null): string {
  const t = (loi ?? '').trim();
  return t ? t : 'Máy chưa làm rõ được ảnh này. Bạn thử ảnh khác.';
}

/** Còn gửi được không, và nếu không thì vì sao (hiện ở màn xác nhận). `daLuu` như cauCho. */
export function guiDuoc(th: TinhHinh, daLuu: boolean): { duoc: boolean; vi?: string } {
  if (th.con_lai <= 0) {
    return th.dang_cho > 0
      ? { duoc: false, vi: 'Lượt còn lại đang dành cho ảnh đang chờ. Chờ ảnh đó xong nhé.' }
      : { duoc: false, vi: `Bạn đã dùng hết ${th.tong} lượt làm rõ ảnh miễn phí.` };
  }
  if (th.dang_cho >= 3) return { duoc: false, vi: 'Bạn đang có 3 ảnh chờ làm rõ. Chờ xong rồi gửi tiếp nhé.' };
  if (!th.may_song && !daLuu) {
    return { duoc: false, vi: 'Máy sửa ảnh đang nghỉ. Bạn lưu ảnh này trước, rồi bấm "Làm rõ ảnh (AI)" ở bàn thờ: máy mở lại sẽ tự làm.' };
  }
  return { duoc: true };
}
