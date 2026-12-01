import type { SupabaseClient } from '@supabase/supabase-js';
import { File, Paths } from 'expo-file-system';
import { KHO } from './thuan';

/**
 * Đọc / ghi file ảnh cho Làm rõ ảnh trên ĐIỆN THOẠI (bản web dùng tep.web.ts).
 * Ảnh thờ nằm trong thư mục của app (file://...), đọc thành ArrayBuffer để gửi lên kho (Supabase khuyên dùng ArrayBuffer
 * trên React Native). Ảnh kết quả tải về thư mục tạm của app qua đường dẫn ký sẵn, rồi màn bàn thờ chép vào ảnh thờ.
 */
export async function docAnhGui(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}

export async function taiAnhXong(s: SupabaseClient, duong: string, viec: string): Promise<string> {
  const { data, error } = await s.storage.from(KHO).createSignedUrl(duong, 300);
  if (error || !data?.signedUrl) throw error ?? new Error('khong_tai_duoc');
  const f = await File.downloadFileAsync(data.signedUrl, new File(Paths.cache, `lam-ro-${viec}.jpg`), { idempotent: true });
  return f.uri;
}
