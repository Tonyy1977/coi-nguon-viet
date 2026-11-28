/** Đo chữ và giới hạn cỡ chữ, dùng chung cho trang chủ và thanh tab. */

/** Chữ trên trang chủ và thanh tab theo cài đặt cỡ chữ của máy, nhưng tối đa 1,15 lần để bố cục không vỡ. */
export const FONT_CAP = 1.15;

/** Chiều cao dòng (làm tròn) cho cỡ chữ. */
export const lh = (size: number, ratio = 1.25) => Math.round(size * ratio);

const NARROW = new Set(['i', 'l', 'j']);
const PUNCT: Record<string, number> = {
  ' ': 0.28, '/': 0.38, ':': 0.3, ';': 0.3, '.': 0.3, ',': 0.3, '(': 0.34, ')': 0.34, '•': 0.45, '-': 0.4, '–': 0.6, '—': 0.9, '·': 0.3,
};

/** Tách dấu ra khỏi chữ cái (NFD); máy nào không hỗ trợ thì giữ nguyên (ước lượng chỉ dư thêm chút ít). */
function nfd(s: string): string {
  try {
    return s.normalize('NFD');
  } catch {
    return s;
  }
}

/** Bề ngang ước lượng của chuỗi, tính theo cỡ chữ (em). Dư khoảng 0–6% so với chữ hệ thống, để chắc vừa. */
export function emWidth(s: string, bold = false): number {
  let w = 0;
  for (const ch of nfd(s)) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x300 && cp <= 0x36f) continue; // dấu thanh, dấu mũ
    if (ch in PUNCT) w += PUNCT[ch];
    else if (ch >= '0' && ch <= '9') w += 0.62;
    else if (ch === 'I') w += 0.28;
    else if (ch === 'M' || ch === 'W') w += 0.86;
    else if (ch !== ch.toLowerCase()) w += 0.68;
    else if (NARROW.has(ch)) w += 0.25;
    else if (ch === 'f' || ch === 't') w += 0.36;
    else if (ch === 'r') w += 0.38;
    else if (ch === 'm') w += 0.86;
    else if (ch === 'w') w += 0.8;
    else w += 0.55;
  }
  return bold ? w * 1.06 : w;
}
