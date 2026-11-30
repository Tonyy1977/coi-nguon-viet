import { RefObject, useEffect, useState } from 'react';
import type { ViewInstance } from 'react-native';
import { LE_O_GO, canCuonThem, laOGo, phanBiChe } from '@/lib/banPhim';

/**
 * Bản web (app cài từ trình duyệt trên iPhone, Android). Trình duyệt di động không co trang lại khi bàn phím ảo mở: bàn phím
 * chỉ làm nhỏ "vùng nhìn thấy" (window.visualViewport), phần dưới trang nằm sau bàn phím. Safari chưa hỗ trợ
 * interactive-widget=resizes-content (caniuse, tới iOS 26.5), KeyboardAvoidingView trên web không làm gì, nên tự làm:
 * - mỗi khung (màn, hộp thoại) tự đo xem đáy mình bị che bao nhiêu để chừa lề dưới chừng đó (useBanPhimChe);
 * - sau khi bàn phím mở xong, ô đang gõ còn bị che thì cuộn khung cuộn gần nhất cho ô lên trên bàn phím.
 * Chỉ tính khi đang gõ trong một ô: rời ô là thôi chừa lề, kể cả khi Safari báo sai cỡ vùng thấy sau khi bàn phím đóng.
 */

/**
 * Web không cất bàn phím khi cuộn: React Native Web coi mọi lần cuộn là kéo (cả lúc trình duyệt tự cuộn tới ô vừa chạm, cả lúc
 * app cuộn giúp cho ô lên trên bàn phím), nên ô vừa chọn bị bỏ chọn ngay, gõ được một chữ là mất.
 */
export const KEO_CAT_BAN_PHIM = 'none' as const;

/** Vùng còn nhìn thấy, toạ độ theo khung trang (như getBoundingClientRect); duoi = Infinity: không gõ, không có bàn phím. */
type Vung = { tren: number; duoi: number };
const KHONG: Vung = { tren: 0, duoi: Infinity };
let vung: Vung = KHONG;
const nghe = new Set<() => void>();
let daGan = false;
let henCuon: ReturnType<typeof setTimeout> | undefined;

function oDangGo(): HTMLElement | null {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement)) return null;
  return laOGo(el.tagName, el.getAttribute('type'), el.isContentEditable) ? el : null;
}

function docVung(): Vung {
  const vv = window.visualViewport;
  // phóng to bằng hai ngón cũng làm vùng thấy nhỏ lại, không phải bàn phím: bỏ qua
  if (!vv || !oDangGo() || vv.scale > 1.05) return KHONG;
  return { tren: vv.offsetTop, duoi: vv.offsetTop + vv.height };
}

function khac(a: Vung, b: Vung) {
  if ((a.duoi === Infinity) !== (b.duoi === Infinity)) return true;
  return Math.abs(a.tren - b.tren) >= 1 || (a.duoi !== Infinity && Math.abs(a.duoi - b.duoi) >= 1);
}

/** Khung cuộn gần nhất chứa ô (ScrollView của React Native Web là một div overflow auto). */
function khungCuon(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}

function cuonOVaoVung() {
  const el = oDangGo();
  if (!el || vung.duoi === Infinity) return;
  const khung = khungCuon(el);
  if (!khung) return;
  // phần còn thấy của ô: trong khung cuộn (khung có thể dừng trên nút Lưu) và trên bàn phím
  const k = khung.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const d = canCuonThem(r.top, r.bottom, Math.max(vung.tren, k.top), Math.min(vung.duoi, k.bottom), LE_O_GO);
  if (d !== 0) khung.scrollBy({ top: d, behavior: 'smooth' });
}

function capNhat() {
  const moi = docVung();
  if (khac(moi, vung)) {
    vung = moi;
    nghe.forEach((f) => f());
  }
  // chờ các khung chừa lề xong (vẽ lại) rồi mới xem ô có bị che không
  if (henCuon) clearTimeout(henCuon);
  henCuon = setTimeout(cuonOVaoVung, 120);
}

function ganNghe() {
  if (daGan) return;
  daGan = true;
  const vv = window.visualViewport;
  vv?.addEventListener('resize', capNhat);
  vv?.addEventListener('scroll', capNhat);
  window.addEventListener('resize', capNhat);
  window.addEventListener('scroll', capNhat);
  document.addEventListener('focusin', capNhat);
  // rời ô: chờ chút cho ô kế tiếp (nếu có) nhận gõ, khỏi giật lên giật xuống khi chuyển ô
  document.addEventListener('focusout', () => setTimeout(capNhat, 60));
}

/** Bàn phím ảo đang che mất bao nhiêu điểm ở đáy khung `ref`; khung cộng chừng đó vào lề dưới của nó. */
export function useBanPhimChe(ref: RefObject<ViewInstance | null>, bat: boolean): number {
  const [che, setChe] = useState(0);
  useEffect(() => {
    if (!bat || typeof window === 'undefined') return;
    ganNghe();
    const tinh = () => {
      const node = ref.current as unknown as HTMLElement | null;
      if (!node || typeof node.getBoundingClientRect !== 'function') return;
      setChe(phanBiChe(node.getBoundingClientRect().bottom, vung.duoi));
    };
    nghe.add(tinh);
    const id = requestAnimationFrame(tinh);
    return () => {
      nghe.delete(tinh);
      cancelAnimationFrame(id);
    };
  }, [bat, ref]);
  return bat ? che : 0;
}
