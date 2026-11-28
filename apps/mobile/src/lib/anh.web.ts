/**
 * Ảnh thờ trên BẢN WEB. React Native chỉ dùng file này khi dựng bản web; iOS / Android vẫn dùng `anh.ts`
 * (chép ảnh vào thư mục của app), không đổi gì.
 *
 * Trình duyệt không có thư mục của app, nên ảnh vừa chọn được thu nhỏ (cạnh dài tối đa 800) rồi cất trong bộ nhớ của
 * trình duyệt (cùng chỗ app cất dữ liệu), mỗi ảnh một khoá theo TÊN FILE như bản điện thoại. Bộ nhớ này chừng 5 MB mỗi
 * trang (vài chục ảnh); đầy thì `luuAnh` báo lỗi và màn thêm ảnh hiện "Chưa lưu được ảnh".
 */
const KEY = 'coi-nguon-viet/anh/';
export const ANH_WEB_MAX = 800;
const QUALITY = 0.8;

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function anhUri(tep: string | undefined): string | null {
  if (!tep) return null;
  try {
    return store()?.getItem(KEY + tep) ?? null;
  } catch {
    return null;
  }
}

/** Thu nhỏ ảnh vừa chọn rồi cất vào trình duyệt. Trả về tên file đã lưu. */
export async function luuAnh(srcUri: string, id: string): Promise<string> {
  const s = store();
  if (!s) throw new Error('Trình duyệt không cho lưu dữ liệu');
  const data = await thuNho(srcUri);
  const tep = `${id}-${Date.now()}.jpg`;
  s.setItem(KEY + tep, data); // bộ nhớ đầy thì trình duyệt báo lỗi ở đây
  return tep;
}

export function xoaAnh(tep: string | undefined): void {
  if (!tep) return;
  try {
    store()?.removeItem(KEY + tep);
  } catch {
    // không xóa được thì thôi
  }
}

/** Cỡ sau khi thu nhỏ: cạnh dài tối đa `max`, giữ tỉ lệ, không phóng to ảnh nhỏ. */
export function coThuNho(w: number, h: number, max = ANH_WEB_MAX): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Thu nhỏ một ảnh (data URL / blob URL) thành ảnh JPEG nhỏ dạng data URL, cạnh dài tối đa `max`. */
export async function thuNho(src: string, max = ANH_WEB_MAX): Promise<string> {
  const img = await moAnh(src);
  const { w, h } = coThuNho(img.naturalWidth, img.naturalHeight, max);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không vẽ được ảnh');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', QUALITY);
}

function moAnh(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không mở được ảnh'));
    img.src = src;
  });
}
