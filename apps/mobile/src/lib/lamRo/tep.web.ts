import type { SupabaseClient } from '@supabase/supabase-js';
import { KHO } from './thuan';

/**
 * Đọc / ghi ảnh cho Làm rõ ảnh trên BẢN WEB. Ảnh thờ trên web là chuỗi data URL (anh.web.ts), đọc thành Blob để gửi lên kho.
 * Ảnh kết quả tải về thành data URL; màn bàn thờ lưu lại qua luuAnh (thu nhỏ, cất vào bộ nhớ trình duyệt) như ảnh chọn mới.
 */
export async function docAnhGui(uri: string): Promise<Blob> {
  const r = await fetch(uri);
  if (!r.ok) throw new Error('khong_doc_duoc_anh');
  return r.blob();
}

export async function taiAnhXong(s: SupabaseClient, duong: string, _viec: string): Promise<string> {
  const { data, error } = await s.storage.from(KHO).download(duong);
  if (error || !data) throw error ?? new Error('khong_tai_duoc');
  return new Promise<string>((ok, loi) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => loi(r.error ?? new Error('khong_doc_duoc_anh'));
    r.readAsDataURL(data);
  });
}
