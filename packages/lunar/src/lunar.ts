/**
 * Lịch âm Việt Nam (múi giờ UTC+7 mặc định).
 *
 * Dựa trên thuật toán thiên văn của Hồ Ngọc Đức (tính điểm sóc và tiết khí),
 * không dùng bảng tra. Lịch âm Việt khác lịch âm Trung Quốc ở một số năm vì
 * Việt Nam dùng UTC+7, Trung Quốc dùng UTC+8.
 *
 * Mọi hàm làm việc với ngày dương "dân sự" (năm/tháng/ngày), không dùng đối
 * tượng Date để tránh lệch múi giờ. Người Việt hải ngoại dùng lịch âm Việt và
 * áp lên ngày dương tại nơi họ sống, nên hàm không cần biết người dùng ở đâu.
 */

export const VN_TZ = 7;

export interface SolarDate {
  day: number;
  month: number;
  year: number;
}

export interface LunarDate {
  day: number;
  month: number;
  year: number;
  /** true nếu là tháng nhuận */
  leap: boolean;
}

const PI = Math.PI;
const floor = Math.floor;
const sin = Math.sin;

/** Số ngày Julian (JDN) từ ngày dương. Hỗ trợ cả lịch Gregory và Julian. */
export function jdFromSolar(day: number, month: number, year: number): number {
  const a = floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  let jd =
    day +
    floor((153 * m + 2) / 5) +
    365 * y +
    floor(y / 4) -
    floor(y / 100) +
    floor(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = day + floor((153 * m + 2) / 5) + 365 * y + floor(y / 4) - 32083;
  }
  return jd;
}

/** Đổi số ngày Julian về ngày dương. */
export function solarFromJd(jd: number): SolarDate {
  let b: number;
  let c: number;
  if (jd > 2299160) {
    const a = jd + 32044;
    b = floor((4 * a + 3) / 146097);
    c = a - floor((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = floor((4 * c + 3) / 1461);
  const e = c - floor((1461 * d) / 4);
  const m = floor((5 * e + 2) / 153);
  const day = e - floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * floor(m / 10);
  const year = b * 100 + d - 4800 + floor(m / 10);
  return { day, month, year };
}

/** Thời điểm sóc (trăng mới) thứ k kể từ 1/1/1900, dạng số ngày Julian. */
function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd1 += 0.00033 * sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let c1 = (0.1734 - 0.000393 * T) * sin(M * dr) + 0.0021 * sin(2 * dr * M);
  c1 = c1 - 0.4068 * sin(Mpr * dr) + 0.0161 * sin(dr * 2 * Mpr);
  c1 = c1 - 0.0004 * sin(dr * 3 * Mpr);
  c1 = c1 + 0.0104 * sin(dr * 2 * F) - 0.0051 * sin(dr * (M + Mpr));
  c1 = c1 - 0.0074 * sin(dr * (M - Mpr)) + 0.0004 * sin(dr * (2 * F + M));
  c1 = c1 - 0.0004 * sin(dr * (2 * F - M)) - 0.0006 * sin(dr * (2 * F + Mpr));
  c1 = c1 + 0.001 * sin(dr * (2 * F - Mpr)) + 0.0005 * sin(dr * (2 * Mpr + M));
  let deltat: number;
  if (T < -11) {
    deltat =
      0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }
  return jd1 + c1 - deltat;
}

/** Kinh độ Mặt Trời (radian) tại thời điểm JD. */
function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * sin(dr * 2 * M) + 0.00029 * sin(dr * 3 * M);
  let L = L0 + DL;
  const omega = 125.04 - 1934.136 * T;
  L = L - 0.00569 - 0.00478 * sin(omega * dr);
  L *= dr;
  L -= PI * 2 * floor(L / (PI * 2));
  return L;
}

/** Ngày bắt đầu tiết khí: kinh độ Mặt Trời lúc hết ngày (nửa đêm sang ngày sau) theo múi giờ tz, chia 24 cung 15°. */
function sunLongitudeTerm(dayNumber: number, tz: number): number {
  return floor((sunLongitude(dayNumber + 0.5 - tz / 24) / PI) * 12);
}

/** Chỉ số cung (0..11) của Mặt Trời vào nửa đêm ngày dayNumber theo múi giờ tz. */
function sunLongitudeSector(dayNumber: number, tz: number): number {
  return floor((sunLongitude(dayNumber - 0.5 - tz / 24) / PI) * 6);
}

/** Ngày (JDN) của sóc thứ k theo múi giờ tz. */
function newMoonDay(k: number, tz: number): number {
  return floor(newMoon(k) + 0.5 + tz / 24);
}

/** Ngày bắt đầu tháng 11 âm lịch của năm dương yy. */
function lunarMonth11(yy: number, tz: number): number {
  const off = jdFromSolar(31, 12, yy) - 2415021;
  const k = floor(off / 29.530588853);
  let nm = newMoonDay(k, tz);
  const sunLong = sunLongitudeSector(nm, tz);
  if (sunLong >= 9) {
    nm = newMoonDay(k - 1, tz);
  }
  return nm;
}

/** Vị trí tháng nhuận so với tháng 11 (a11). */
function leapMonthOffset(a11: number, tz: number): number {
  const k = floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = sunLongitudeSector(newMoonDay(k + i, tz), tz);
  do {
    last = arc;
    i += 1;
    arc = sunLongitudeSector(newMoonDay(k + i, tz), tz);
  } while (arc !== last && i < 14);
  return i - 1;
}

/** Đổi ngày dương sang âm lịch. */
export function solarToLunar(
  day: number,
  month: number,
  year: number,
  tz: number = VN_TZ,
): LunarDate {
  const dayNumber = jdFromSolar(day, month, year);
  // k ước lượng theo chu kỳ trung bình có thể lệch 1 khi trăng mới rơi sát
  // nửa đêm, nên hiệu chỉnh: monthStart là ngày sóc lớn nhất không vượt quá dayNumber.
  let k = floor((dayNumber - 2415021.076998695) / 29.530588853);
  while (newMoonDay(k + 1, tz) <= dayNumber) {
    k += 1;
  }
  while (newMoonDay(k, tz) > dayNumber) {
    k -= 1;
  }
  const monthStart = newMoonDay(k, tz);
  let a11 = lunarMonth11(year, tz);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = year;
    a11 = lunarMonth11(year - 1, tz);
  } else {
    lunarYear = year + 1;
    b11 = lunarMonth11(year + 1, tz);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = floor((monthStart - a11) / 29);
  let leap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = leapMonthOffset(a11, tz);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        leap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }
  return { day: lunarDay, month: lunarMonth, year: lunarYear, leap };
}

/**
 * Đổi ngày âm sang dương. Trả về null nếu ngày âm không tồn tại
 * (ví dụ ngày 30 của tháng thiếu, hoặc tháng nhuận không có trong năm đó).
 */
export function lunarToSolar(
  lunar: LunarDate,
  tz: number = VN_TZ,
): SolarDate | null {
  const { day, month, year, leap } = lunar;
  let a11: number;
  let b11: number;
  if (month < 11) {
    a11 = lunarMonth11(year - 1, tz);
    b11 = lunarMonth11(year, tz);
  } else {
    a11 = lunarMonth11(year, tz);
    b11 = lunarMonth11(year + 1, tz);
  }
  const k = floor(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let off = month - 11;
  if (off < 0) {
    off += 12;
  }
  if (b11 - a11 > 365) {
    const leapOff = leapMonthOffset(a11, tz);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) {
      leapMonth += 12;
    }
    if (leap && month !== leapMonth) {
      return null;
    } else if (leap || off >= leapOff) {
      off += 1;
    }
  } else if (leap) {
    return null;
  }
  const monthStart = newMoonDay(k + off, tz);
  const solar = solarFromJd(monthStart + day - 1);
  // Kiểm tra vòng: ngày âm phải đổi ngược về đúng chính nó
  const back = solarToLunar(solar.day, solar.month, solar.year, tz);
  if (
    back.day !== day ||
    back.month !== month ||
    back.year !== year ||
    back.leap !== leap
  ) {
    return null;
  }
  return solar;
}

/** Cộng (hoặc trừ) số ngày vào một ngày dương. */
export function addDays(date: SolarDate, n: number): SolarDate {
  return solarFromJd(jdFromSolar(date.day, date.month, date.year) + n);
}

export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
export const CHI = [
  'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ',
  'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi',
];

/** Tên năm Can Chi của năm âm lịch, ví dụ 2026 -> "Bính Ngọ". */
export function canChiYear(lunarYear: number): string {
  const can = (((lunarYear + 6) % 10) + 10) % 10;
  const chi = (((lunarYear + 8) % 12) + 12) % 12;
  return `${CAN[can]} ${CHI[chi]}`;
}

/** Số ngày của một tháng âm (29 hoặc 30). */
export function daysInLunarMonth(
  month: number,
  year: number,
  leap: boolean,
  tz: number = VN_TZ,
): number | null {
  const first = lunarToSolar({ day: 1, month, year, leap }, tz);
  if (!first) {
    return null;
  }
  const thirty = lunarToSolar({ day: 30, month, year, leap }, tz);
  return thirty ? 30 : 29;
}

/** Can Chi của ngày dương, ví dụ 1/1/2000 -> "Mậu Ngọ". Ngày Can Chi chạy liên tục 60 ngày một vòng, không phụ thuộc múi giờ. */
export function canChiNgay(d: SolarDate): string {
  const jd = jdFromSolar(d.day, d.month, d.year);
  return `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`;
}

/**
 * Giờ hoàng đạo của một ngày: 6 trong 12 giờ (chỉ số trong CHI, 0 = giờ Tý 23:00–1:00), theo chi của ngày.
 * Ngày Tý, Ngọ: Tý Sửu Mão Ngọ Thân Dậu; Sửu, Mùi: Dần Mão Tỵ Thân Tuất Hợi; Dần, Thân: Tý Sửu Thìn Tỵ Mùi Tuất;
 * Mão, Dậu: Tý Dần Mão Ngọ Mùi Dậu; Thìn, Tuất: Dần Thìn Tỵ Thân Dậu Hợi; Tỵ, Hợi: Sửu Thìn Ngọ Mùi Tuất Hợi.
 */
const GIO_HOANG_DAO = ['110100101100', '001101001011', '110011010010', '101100110100', '001011001101', '010010110011'];
export function gioHoangDao(d: SolarDate): number[] {
  const chiNgay = (jdFromSolar(d.day, d.month, d.year) + 1) % 12;
  const mau = GIO_HOANG_DAO[chiNgay % 6];
  return [...mau].flatMap((c, i) => (c === '1' ? [i] : []));
}

/** 24 tiết khí theo kinh độ Mặt Trời, chỉ số 0 = Xuân phân (0°), mỗi tiết 15°. */
export const TIET_KHI = [
  'Xuân Phân', 'Thanh Minh', 'Cốc Vũ', 'Lập Hạ', 'Tiểu Mãn', 'Mang Chủng',
  'Hạ Chí', 'Tiểu Thử', 'Đại Thử', 'Lập Thu', 'Xử Thử', 'Bạch Lộ',
  'Thu Phân', 'Hàn Lộ', 'Sương Giáng', 'Lập Đông', 'Tiểu Tuyết', 'Đại Tuyết',
  'Đông Chí', 'Tiểu Hàn', 'Đại Hàn', 'Lập Xuân', 'Vũ Thủy', 'Kinh Trập',
];

/** Tiết khí của một ngày (chỉ số trong TIET_KHI). Ngày tiết bắt đầu đã tính là tiết mới, theo giờ Việt Nam. */
export function tietKhi(d: SolarDate, tz: number = VN_TZ): number {
  return sunLongitudeTerm(jdFromSolar(d.day, d.month, d.year), tz);
}

/** Các tiết khí bắt đầu trong một năm dương (24 tiết, theo thứ tự ngày, từ Tiểu Hàn đầu tháng 1). */
export function tietKhiTrongNam(year: number, tz: number = VN_TZ): { index: number; ten: string; batDau: SolarDate }[] {
  const out: { index: number; ten: string; batDau: SolarDate }[] = [];
  const dau = jdFromSolar(1, 1, year);
  const cuoi = jdFromSolar(31, 12, year);
  let truoc = sunLongitudeTerm(dau - 1, tz);
  for (let jd = dau; jd <= cuoi; jd += 1) {
    const t = sunLongitudeTerm(jd, tz);
    if (t !== truoc) out.push({ index: t, ten: TIET_KHI[t], batDau: solarFromJd(jd) });
    truoc = t;
  }
  return out;
}
