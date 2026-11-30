import type { SolarDate } from '@chua/lunar';
import { fmtSolar } from './gio';
import { tabBarHeight } from './tabs';
import { FONT_CAP, emWidth, lh } from './textFit';

export { FONT_CAP, emWidth, lh };

/**
 * Bố cục trang chủ Cội Nguồn Việt, tính sẵn theo bề ngang, chiều cao, vùng an toàn và cỡ chữ của máy
 * (hàm thuần, có test). Chữ trên trang chủ tự tính cỡ (không để hệ điều hành phóng thêm) nên biết trước
 * chữ chiếm bao nhiêu chỗ: dòng nào cũng vừa một dòng, ô nào cũng đủ cao.
 */

/** Ảnh tiêu đề (bản chốt 1740x904, bỏ phần trắng trơn ở đáy còn 868). Toạ độ tính theo px của ảnh này. */
export const HEADER_ART = {
  w: 1740,
  h: 868,
  /** mép trên cây logo */
  treeTop: 179,
  /** tâm dọc của nút cài đặt (vùng trời bên phải, trên ngọn tre) */
  gearY: 250,
  /** khung logo: cây + chữ + khẩu hiệu */
  logo: { x0: 459, x1: 1303, y0: 179, y1: 520 },
};
export const GEAR_R = 20;
/** Ô giỗ: nửa trái (bàn thờ) và nửa phải (nền trơn) cắt từ ảnh mẫu cao 167 px, đã nối thêm 60 px nền phía trên. */
export const GIO_ART = { leftW: 352, h: 167, ext: 60, fullW: 804, divX: 343.5 };
export const DI_SAN_AR = 801 / 183;
export const CHIM_LAC_AR = 198 / 84;

/** Lề hai bên, khoảng cách giữa các thẻ */
export const M = 12;
export const GAP = 10;
/** Ô Âm lịch đè lên phần mờ ở đáy ảnh tiêu đề */
export const CARD_OVERLAP = 6;
/** Phần tối thiểu của hàng Gia đình / Tộc họ / Văn hoá phải lộ ra ở màn hình đầu tiên */
export const PEEK = 40;


/** Hệ số theo bề ngang: máy 360 nhỏ hơn 10%, Pro Max lớn hơn 10%. */
export function widthScale(W: number): number {
  return Math.min(1.1, Math.max(0.9, W / 400));
}

/** Hệ số chữ = bề ngang x cỡ chữ của máy (giới hạn 0,85 .. 1,15; máy rất thấp có thể giới hạn chặt hơn). */
export function typeScale(W: number, fontScale: number, cap = FONT_CAP): number {
  return widthScale(W) * Math.min(cap, Math.max(0.85, fontScale || 1));
}

// ---------- ảnh tiêu đề ----------

export interface HeaderGeom {
  /** mép trên ảnh so với mép trên màn hình (âm: phần trắng phía trên bị cắt bớt) */
  top: number;
  artH: number;
  total: number;
  /** tỉ lệ pt trên px của ảnh */
  s: number;
  gear: { cx: number; cy: number; r: number };
}

/**
 * Ảnh tiêu đề trải hết bề ngang. Cây logo đặt ngay dưới thanh trạng thái: máy có tai thỏ / Dynamic Island
 * thì sát đáy đảo (insetTop - 8), máy khác thì ngay dưới thanh trạng thái. Khoảng trắng phía trên dư thì cắt bớt,
 * thiếu thì đẩy ảnh xuống và tô cùng màu trời.
 */
export function headerGeom(W: number, insetTop: number): HeaderGeom {
  const s = W / HEADER_ART.w;
  const artH = HEADER_ART.h * s;
  const want = insetTop >= 40 ? insetTop - 8 : insetTop + 2;
  const top = want - HEADER_ART.treeTop * s;
  const cx = Math.min(W * 0.93, W - 12 - GEAR_R);
  const cy = Math.max(insetTop + GEAR_R + 4, top + HEADER_ART.gearY * s);
  return { top, artH, total: top + artH, s, gear: { cx, cy, r: GEAR_R } };
}

// ---------- ô Âm lịch hôm nay ----------

export interface AmLichText {
  title: string;
  nam: string;
  r1: string;
  r2: string;
}

export const AL_PAD = { v: 10, h: 12 };

/**
 * Cột trái (ngày âm, to) và cột phải (ngày lễ tới, 2 dòng) chia nhau bề ngang. Mỗi dòng bên phải luôn vừa một dòng:
 * thiếu chỗ thì thu chữ bên phải (tối đa 15%), vẫn thiếu thì thu tiêu đề bên trái (tối đa 25%),
 * trường hợp hiếm (tháng nhuận + tên lễ dài, chữ rất to) thì thu đều cả hai.
 */
export function amLichPlan(W: number, ts: number, t: AmLichText, tight = false) {
  const w = widthScale(W);
  const inner = W - 2 * M - 2 * AL_PAD.h - 2;
  const icon = Math.round(19 * w);
  const chev = Math.round(17 * w);
  const DIV = 21; // vạch ngăn + hai bên
  const avail = inner - DIV - (chev + 6); // phần chữ của hai cột
  const lab = 14 * ts;
  const ttl0 = 20 * ts;
  const rgt0 = 13.5 * ts;
  const rEm = Math.max(emWidth(t.r1), emWidth(t.r2));
  const tEm = emWidth(t.title, true);
  const fixedLeft = Math.max(icon + 7 + emWidth('Âm lịch hôm nay') * lab, emWidth(t.nam) * lab);
  const need = (ttl: number, rgt: number) => Math.max(fixedLeft, tEm * ttl) + rEm * rgt;
  let ttl = ttl0;
  let rgt = rgt0;
  if (need(ttl, rgt) > avail) {
    // 1) thu chữ bên phải
    rgt = Math.max(rgt0 * 0.85, (avail - Math.max(fixedLeft, tEm * ttl)) / rEm);
    // 2) thu tiêu đề
    if (need(ttl, rgt) > avail) ttl = Math.max(ttl0 * 0.75, (avail - rEm * rgt) / tEm);
    // 3) thu đều cả hai
    if (need(ttl, rgt) > avail) {
      let lo = 0.5;
      let hi = 1;
      for (let i = 0; i < 30; i += 1) {
        const q = (lo + hi) / 2;
        if (need(ttl * q, rgt * q) <= avail) lo = q;
        else hi = q;
      }
      ttl *= lo;
      rgt *= lo;
    }
  }
  const leftW = Math.max(fixedLeft, tEm * ttl);
  const rightW = avail - leftW;
  const leftH = lh(lab, 1.28) + 3 + lh(ttl, 1.2) + 1 + lh(lab, 1.28);
  const rightH = 2 * lh(rgt, 1.3);
  return { lab, ttl, rgt, icon, chev, leftW, rightW, h: Math.max(leftH, rightH) + 2 * (tight ? 7 : AL_PAD.v) + 2 };
}

// ---------- ô Ngày giỗ sắp tới ----------

export interface GioText {
  title: string;
  full: string;
  short: string;
}

/**
 * Ô giỗ cao theo 3 dòng chữ (Ngày giỗ sắp tới / Giỗ ... / ngày + còn mấy ngày), không thấp hơn tỉ lệ ảnh mẫu.
 * Hình bàn thờ giữ bề ngang, neo đáy; ô cao hơn thì lộ thêm phần nền đã nối sẵn phía trên.
 */
export function gioPlan(W: number, ts: number, t: GioText, tight = false) {
  const w = widthScale(W);
  const banW = W - 2 * M;
  const H0 = Math.round(Math.min(92, Math.max(74, (banW * GIO_ART.h) / GIO_ART.fullW)));
  const k = H0 / GIO_ART.h;
  const leftW = GIO_ART.leftW * k;
  const chev = Math.round(18 * w);
  const textL = leftW + 10;
  const textW = banW - textL - (8 + chev + 4);
  const lab = 13.5 * ts;
  let ttl = 24 * ts;
  let date = 14 * ts;
  const ttlEm = emWidth(t.title, true);
  if (ttlEm * ttl > textW) ttl = Math.max(ttl * 0.7, textW / ttlEm);
  let dateText = t.full;
  if (emWidth(t.full) * date > textW) {
    dateText = t.short;
    const e = emWidth(t.short);
    if (e * date > textW) date = Math.max(date * 0.8, textW / e);
  }
  const PAD = tight ? 7 : 10;
  const need = PAD + lh(lab) + 1 + lh(ttl, 1.15) + 1 + lh(date) + PAD;
  return {
    h: Math.max(H0, need),
    imgH: (GIO_ART.h + GIO_ART.ext) * k,
    leftW,
    divX: GIO_ART.divX * k,
    textL,
    textW,
    lab,
    ttl,
    date,
    dateText,
    icon: Math.round(15 * w),
    chev,
  };
}

// ---------- Thông báo mới ----------

export function noticePlan(W: number, ts: number, descLines: 1 | 2, tight = false, count: 1 | 2 | 3 = 3) {
  const w = widthScale(W);
  const head = 15.5 * ts;
  const link = 13.5 * ts;
  const title = 14.5 * ts;
  const desc = 12.5 * ts;
  const padV = tight ? 5 : 7;
  const headH = Math.max(tight ? 36 : 40, lh(head) + (tight ? 12 : 16));
  // chiều cao dòng: chữ + đệm, không dưới 44–46 để dễ chạm
  const rowH = Math.max(tight ? 44 : 46, padV * 2 + lh(title) + 1 + descLines * lh(desc, 1.32));
  return {
    head,
    link,
    title,
    desc,
    lhTitle: lh(title),
    lhDesc: lh(desc, 1.32),
    descLines,
    padV,
    icon: Math.round(26 * w),
    iconW: Math.round(38 * w),
    megaphone: Math.round(23 * w),
    chev: Math.round(17 * w),
    headH,
    rowH,
    /** số thông báo hiện (máy thấp bớt còn 2, Android 640 còn 1, để vẫn lộ hàng Gia đình / Tộc họ / Văn hoá) */
    count,
    // viền 1 + đệm trên 2 + đầu thẻ + các dòng + đệm dưới 2 + viền 1
    h: 2 + 2 + headH + count * rowH + 2,
  };
}

// ---------- Đi chùa online / Đi lễ online (dưới ô giỗ) ----------

/**
 * Hai banner chung một hàng dưới ô giỗ (Khoa chốt 29/11/2026, làm thành banner 30/11/2026): vào thẳng Phật đường online /
 * Thánh đường online. Banner cao gấp đôi hàng nút cũ (44 → 88), nền là ảnh bàn thờ, nhãn nhỏ + nút mũi tên ở trên, tên đậm và
 * một dòng ghi chú ở dưới.
 */
export const ONLINE_NUT = ['Đi chùa online', 'Đi lễ online'] as const;
/** Dòng ghi chú dưới tên: việc làm được trong phòng (Phật đường không có thắp hương; thắp hương ở Bàn thờ). */
export const ONLINE_GHI_CHU = ['Lạy Phật, tụng kinh', 'Dự lễ, cầu nguyện'] as const;
/** Các nhãn nhỏ có thể hiện (để tính cỡ chữ vừa chỗ theo nhãn dài nhất), xem nhanChuaOnline trong online.ts. */
export const ONLINE_NHAN = ['Tụng kinh 20:00', 'Đang tụng kinh', 'Mở cửa 24/24'] as const;
/** Khoảng giữa hai banner, như hàng Gia đình / Tộc họ / Văn hoá. */
export const ONLINE_GAP = 7;

const emLon = (ds: readonly string[], bold = false) => Math.max(...ds.map((t) => emWidth(t, bold)));

/**
 * Banner cao gấp đôi hàng nút cũ: 88 (cũ 44); máy thấp 80; máy rất thấp (Android 640) gọn 64: bỏ nhãn nhỏ. Không có nút mũi
 * tên: ảnh tượng Phật / thánh giá đặt lệch phải, góc trên trái là nhãn nhỏ, dưới trái là tên đậm và ghi chú (không che mặt tượng).
 * Chiều cao cố định, chữ tự nhỏ lại cho vừa (tên tối đa 18 theo cỡ chữ máy).
 */
export function onlinePlan(W: number, ts: number, tight = false, gon = false) {
  const w = widthScale(W);
  const btnW = (W - 2 * M - ONLINE_GAP) / 2;
  const padH = Math.round(11 * w);
  const padV = gon ? 8 : tight ? 7 : 9;
  const full = btnW - 2 * padH;
  // máy rộng (Pro Max) mọi thứ lớn theo bề ngang nên banner cũng cao theo, giữ đủ chỗ cho tên to
  const h = gon ? 64 : Math.round((tight ? 80 : 88) * Math.max(1, w));
  // nhãn nhỏ góc trên trái: chừa chấm và đệm, không lấn quá 3/4 bề ngang (để lộ hào quang / thánh giá)
  const chipPadH = 7;
  const dot = 6;
  const chipRoom = full * 0.75 - 2 * chipPadH - dot - 4;
  const chip = Math.min(10.5 * ts, chipRoom / emLon(ONLINE_NHAN, true));
  const chipH = lh(chip) + 6;
  const topRow = gon ? 0 : chipH;
  // mũi tên › ở góc phải dưới, ngang dòng ghi chú, trên nền nâu đậm của ảnh cho rõ (Khoa 30/11/2026)
  const chev = Math.round(18 * w);
  const chevR = 8;
  // tên và ghi chú một dòng, vừa bề ngang và vừa chiều cao còn lại; ghi chú (cùng dòng mũi tên) chừa chỗ cho mũi tên
  const textW = full;
  const noteW = btnW - padH - (chevR + chev + 4);
  const note = Math.min(12.5 * ts, noteW / emLon(ONLINE_GHI_CHU));
  const conCao = h - 2 * padV - topRow - (gon ? 0 : 4) - lh(note);
  const title = Math.min(18 * ts, textW / emLon(ONLINE_NUT, true), (conCao - 0.5) / 1.15);
  // giữa mũi tên ngang giữa dòng ghi chú (dòng cuối, cách đáy padV)
  const chevBottom = padV + (lh(note) - chev) / 2;
  return { h, gon, btnW, padH, padV, title, note, chip, chipPadH, chipH, dot, chipRoom, textW, noteW, chev, chevR, chevBottom, topRow };
}

// ---------- Gia đình / Tộc họ / Văn hoá ----------

export function tilePlan(W: number, ts: number) {
  const w = widthScale(W);
  const title = 15 * ts;
  const sub = 10.5 * ts;
  const iconBox = Math.round(40 * w);
  return {
    icon: Math.round(37 * w),
    chimLacH: Math.round(31 * w),
    iconBox,
    title,
    sub,
    padV: 10,
    h: 2 + 10 + iconBox + 3 + lh(title, 1.2) + 2 + lh(sub) + 10,
  };
}

// ---------- cả trang ----------

export interface HomeInput {
  W: number;
  H: number;
  insetTop: number;
  insetBottom: number;
  fontScale: number;
  amLich: AmLichText;
  gio: GioText;
}

/** Các mức thu gọn, thử lần lượt cho tới khi hàng Gia đình / Tộc họ / Văn hoá lộ ra ở màn hình đầu tiên. */
const LEVELS: { descLines: 1 | 2; tight: boolean; cap: number; notices: 1 | 2 | 3; gon: boolean }[] = [
  { descLines: 2, tight: false, cap: FONT_CAP, notices: 3, gon: false }, // bình thường
  { descLines: 1, tight: false, cap: FONT_CAP, notices: 3, gon: false }, // mô tả thông báo 1 dòng
  { descLines: 1, tight: true, cap: FONT_CAP, notices: 3, gon: false }, // + khoảng đệm gọn (banner online 80)
  { descLines: 1, tight: true, cap: FONT_CAP, notices: 2, gon: false }, // + bớt 1 thông báo, giữ cỡ chữ
  { descLines: 1, tight: true, cap: 1, notices: 2, gon: false }, // + chữ trang chủ không phóng theo máy (chữ rất to)
  { descLines: 1, tight: true, cap: 1, notices: 2, gon: true }, // + banner online gọn 64 (máy rất thấp)
  { descLines: 1, tight: true, cap: 1, notices: 1, gon: true }, // + còn 1 thông báo (Android 640)
];

/**
 * Tính toàn bộ bố cục. Máy thường dùng mức bình thường; máy thấp (iPhone SE, Android 640) hoặc chữ rất to
 * thì thu gọn dần theo LEVELS để vẫn thấy phần trên hàng Gia đình / Tộc họ / Văn hoá.
 * Thứ tự từ trên xuống: ảnh tiêu đề, Âm lịch, Ngày giỗ, hàng Đi chùa online / Đi lễ online, Thông báo mới, Gia đình...
 */
export function homePlan(i: HomeInput) {
  const header = headerGeom(i.W, i.insetTop);
  const visibleBottom = i.H - tabBarHeight(i.insetBottom);
  const build = (L: (typeof LEVELS)[number], level: number) => {
    const ts = typeScale(i.W, i.fontScale, L.cap);
    const gap = L.tight ? 8 : GAP;
    const al = amLichPlan(i.W, ts, i.amLich, L.tight);
    const gio = gioPlan(i.W, ts, i.gio, L.tight);
    const online = onlinePlan(i.W, ts, L.tight, L.gon);
    const notices = noticePlan(i.W, ts, L.descLines, L.tight, L.notices);
    const tiles = tilePlan(i.W, ts);
    const tilesTop = header.total - CARD_OVERLAP + al.h + gap + gio.h + gap + online.h + gap + notices.h + gap;
    return { level, ts, gap, w: widthScale(i.W), header, al, gio, online, notices, tiles, tilesTop, visibleBottom };
  };
  let p = build(LEVELS[0], 0);
  for (let k = 1; k < LEVELS.length && p.tilesTop + PEEK > visibleBottom; k += 1) p = build(LEVELS[k], k);
  return p;
}

// ---------- chữ ----------

interface ObLike {
  days: number;
  solar: SolarDate;
  lunar: { month: number };
  observances: { kind: string; nameVi: string; id?: string }[];
}

/** Tên ngắn cho các ngày lễ tên dài, để ô Âm lịch không phải xuống dòng. */
const TEN_NGAN: Record<string, string> = {
  'quan-am-dan-sinh': 'Vía Quan Âm',
  'quan-am-thanh-dao': 'Vía Quan Âm',
  'quan-am-xuat-gia': 'Vía Quan Âm',
  'thuong-nguyen': 'Rằm tháng Giêng',
  // lễ Công giáo (ngayLe.ts)
  'me-thien-chua': 'Lễ Mẹ Thiên Chúa',
  'hien-linh': 'Lễ Hiển Linh',
  'kinh-nho-to-tien': 'Kính nhớ Tổ tiên',
  giuse: 'Lễ Thánh Giuse',
  'le-la': 'Lễ Lá',
  'hien-xuong': 'Lễ Hiện Xuống',
  'minh-mau-thanh': 'Lễ Mình Máu Thánh',
  'phero-phaolo': 'Lễ Phêrô Phaolô',
  'cac-thanh': 'Lễ Các Thánh',
  'cac-dang': 'Lễ Các Linh Hồn',
  'kito-vua': 'Lễ Kitô Vua',
  'tu-dao-vn': 'Lễ Tử Đạo Việt Nam',
  'mua-vong': 'Mùa Vọng',
  'vo-nhiem': 'Đức Mẹ Vô Nhiễm',
  'thanh-gia': 'Lễ Thánh Gia',
};

/** Tên ngày lễ: lễ hằng tháng ghi kèm tháng âm ("Mùng 1 tháng 11"). */
export function obName(ob: ObLike): string {
  const o = ob.observances[0];
  if (o.kind === 'monthly') return `${o.nameVi} tháng ${ob.lunar.month}`;
  return (o.id && TEN_NGAN[o.id]) || o.nameVi;
}

/** Hai dòng bên phải ô Âm lịch: "Mùng 1 tháng 11:" / "còn 14 ngày (9/12)". */
export function obLines(ob: ObLike | null): [string, string] | null {
  if (!ob || ob.observances.length === 0) return null;
  const name = obName(ob);
  if (ob.days === 0) return ['Hôm nay là', name];
  const when = `(${ob.solar.day}/${ob.solar.month})`;
  return [`${name}:`, ob.days === 1 ? `ngày mai ${when}` : `còn ${ob.days} ngày ${when}`];
}

/** Dòng ngày của ô giỗ: "13/12/2026 • Còn 18 ngày" (chỗ hẹp thì bỏ năm: "13/12 • Còn 18 ngày"). */
export function gioLine(toi: { solar: SolarDate; conLai: number }, year = true): string {
  const con = toi.conLai === 0 ? 'Hôm nay' : toi.conLai === 1 ? 'Ngày mai' : `Còn ${toi.conLai} ngày`;
  const d = year ? fmtSolar(toi.solar) : fmtSolar(toi.solar).slice(0, 5);
  return `${d} • ${con}`;
}
