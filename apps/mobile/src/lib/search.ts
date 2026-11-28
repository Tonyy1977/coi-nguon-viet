import type { Temple } from './mock';

/** Bỏ dấu, chữ thường: gõ "an lac" vẫn ra "An Lạc". */
export function bo_dau(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Tìm chùa theo tên hoặc thành phố. Mỗi từ gõ vào đều phải có mặt (không cần đúng thứ tự). */
export function searchTemples(temples: Temple[], query: string): Temple[] {
  const words = bo_dau(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return temples;
  return temples.filter((t) => {
    const hay = bo_dau(`${t.name} ${t.city}`);
    return words.every((w) => hay.includes(w));
  });
}
