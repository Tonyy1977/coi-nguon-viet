import { Directory, File, Paths } from 'expo-file-system';

/**
 * Ảnh thờ lưu trong thư mục tài liệu của app, chỉ nhớ TÊN FILE (không nhớ đường dẫn đầy đủ),
 * vì đường dẫn tuyệt đối có thể đổi khi app cập nhật.
 */
const DIR = 'ban-tho';

function dir(): Directory {
  const d = new Directory(Paths.document, DIR);
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

export function anhUri(tep: string | undefined): string | null {
  if (!tep) return null;
  try {
    const f = new File(Paths.document, DIR, tep);
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

/** Chép ảnh vừa chọn vào thư mục của app. Trả về tên file đã lưu. */
export async function luuAnh(srcUri: string, id: string): Promise<string> {
  const clean = srcUri.split('?')[0];
  const ext = (clean.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const tep = `${id}-${Date.now()}.${ext}`;
  await new File(srcUri).copy(new File(dir(), tep));
  return tep;
}

export function xoaAnh(tep: string | undefined): void {
  if (!tep) return;
  try {
    const f = new File(Paths.document, DIR, tep);
    if (f.exists) f.delete();
  } catch {
    // không xóa được thì thôi
  }
}
