/**
 * Nháp của hộp Thêm / Sửa ảnh thờ, cho BẢN WEB: đăng nhập bằng Apple / Google trên web là rời trang rồi quay lại (trang tải
 * lại từ đầu), nên trước khi rời trang thì cất những gì đang nhập (cả ảnh vừa chọn) vào bộ nhớ trình duyệt, quay về là mở
 * lại hộp đó với đúng các ô ấy và làm tiếp Làm rõ ảnh. Điện thoại đăng nhập ngay trong app nên không cần.
 */
export interface NhapThemAnh {
  /** sửa ảnh thờ đã có (id); trống = đang thêm ảnh mới */
  anhId?: string;
  ten: string;
  huy: string;
  sinh: string;
  d: string;
  m: string;
  mat: string;
  gioChon: string | null;
  /** ảnh đang chọn (data URL trên web), trống = giữ ảnh đang có */
  anh: string | null;
  /** quay về thì mở luôn Làm rõ ảnh */
  lamRo: boolean;
  luc: number;
}

const KHOA = 'coi-nguon-viet/nhap-them-anh';
/** Nháp cũ hơn chừng này thì bỏ (người dùng đã rời đi, không quay lại). */
export const NHAP_HET_HAN = 30 * 60 * 1000;

function boNho(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function luuNhap(n: Omit<NhapThemAnh, 'luc'>, now = Date.now()): boolean {
  try {
    boNho()?.setItem(KHOA, JSON.stringify({ ...n, luc: now }));
    return true;
  } catch {
    return false; // bộ nhớ đầy: quay về thì mở hộp trống
  }
}

/** Kiểm tra nháp đọc ra (có thể hỏng / do bản cũ ghi). */
export function nhapHopLe(x: unknown, now = Date.now()): NhapThemAnh | null {
  if (!x || typeof x !== 'object') return null;
  const n = x as Partial<NhapThemAnh>;
  const chuoi = (v: unknown) => typeof v === 'string';
  if (!chuoi(n.ten) || !chuoi(n.huy) || !chuoi(n.sinh) || !chuoi(n.d) || !chuoi(n.m) || !chuoi(n.mat)) return null;
  if (typeof n.luc !== 'number' || now - n.luc > NHAP_HET_HAN || n.luc > now + 60_000) return null;
  return {
    anhId: chuoi(n.anhId) ? n.anhId : undefined,
    ten: n.ten!,
    huy: n.huy!,
    sinh: n.sinh!,
    d: n.d!,
    m: n.m!,
    mat: n.mat!,
    gioChon: chuoi(n.gioChon) ? n.gioChon! : null,
    anh: chuoi(n.anh) && /^data:image\//.test(n.anh!) ? n.anh! : null,
    lamRo: n.lamRo === true,
    luc: n.luc,
  };
}

/** Đọc nháp rồi xoá luôn (chỉ mở lại một lần). */
export function layNhap(now = Date.now()): NhapThemAnh | null {
  const s = boNho();
  if (!s) return null;
  try {
    const raw = s.getItem(KHOA);
    s.removeItem(KHOA);
    return raw ? nhapHopLe(JSON.parse(raw), now) : null;
  } catch {
    return null;
  }
}

/** Ảnh đang chọn trên web thường là blob: (mất khi tải lại trang): đổi thành data URL để cất vào nháp. */
export async function anhThanhChuoi(uri: string): Promise<string | null> {
  if (uri.startsWith('data:image/')) return uri;
  try {
    const b = await (await fetch(uri)).blob();
    return await new Promise<string>((ok, loi) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => loi(r.error ?? new Error('khong_doc_duoc_anh'));
      r.readAsDataURL(b);
    });
  } catch {
    return null;
  }
}
