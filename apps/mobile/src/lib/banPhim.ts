/**
 * Phép tính né bàn phím ảo, dùng chung cho iOS, Android và bản web (src/components/banPhim*.ts).
 * Không đụng tới React Native để chạy thử được bằng vitest.
 */

/** Chừa thêm giữa nội dung và mép trên bàn phím khi đã đẩy lên (điểm). */
export const LE_BAN_PHIM = 8;
/** Ô đang gõ cuộn tới cách mép vùng còn thấy ít nhất chừng này (điểm), không sát rạt bàn phím. */
export const LE_O_GO = 24;

/**
 * Bàn phím che mất bao nhiêu của một khung: mép dưới khung trừ mép trên bàn phím (hoặc mép dưới phần màn hình còn thấy),
 * không âm, làm tròn. Không có bàn phím (Infinity, NaN) thì 0.
 */
export function phanBiChe(dayKhung: number, mepTrenBanPhim: number): number {
  if (!Number.isFinite(mepTrenBanPhim) || !Number.isFinite(dayKhung)) return 0;
  return Math.max(0, Math.round(dayKhung - mepTrenBanPhim));
}

/**
 * Ô đang gõ (từ `tren` tới `duoi`) cần cuộn thêm bao nhiêu để nằm gọn trong vùng còn thấy (`vungTren` tới `vungDuoi`), chừa lề `le`:
 * dương là cuộn nội dung lên (ô đang bị bàn phím che), âm là cuộn xuống (ô khuất phía trên), 0 là đã thấy rõ.
 * Ô cao hơn cả vùng thấy (ô soạn nhiều dòng) thì đưa mép trên ô lên đầu vùng.
 */
export function canCuonThem(tren: number, duoi: number, vungTren: number, vungDuoi: number, le = LE_O_GO): number {
  if (duoi - tren + 2 * le > vungDuoi - vungTren) return Math.round(tren - le - vungTren);
  if (duoi + le > vungDuoi) return Math.round(duoi + le - vungDuoi);
  if (tren - le < vungTren) return Math.round(tren - le - vungTren);
  return 0;
}

const KHONG_GO = ['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'];

/** Phần tử này có mở bàn phím ảo khi được chọn không: ô nhập chữ / số, vùng soạn nhiều dòng, vùng sửa được. */
export function laOGo(the: string, kieu?: string | null, suaDuoc?: boolean): boolean {
  if (suaDuoc) return true;
  const t = the.toUpperCase();
  if (t === 'TEXTAREA') return true;
  if (t !== 'INPUT') return false;
  return !KHONG_GO.includes((kieu || 'text').toLowerCase());
}
