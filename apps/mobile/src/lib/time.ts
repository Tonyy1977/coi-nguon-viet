import { SolarDate, canChiYear, solarToLunar } from '@chua/lunar';
import { leSapToi } from './ngayLe';
import type { TonGiao } from './tonGiao';

export function todaySolar(now: Date = new Date()): SolarDate {
  return { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
}

export function lunarToday(now: Date = new Date()) {
  const s = todaySolar(now);
  const l = solarToLunar(s.day, s.month, s.year);
  return { solar: s, lunar: l, canChi: canChiYear(l.year) };
}

/**
 * Ngày lễ gần nhất sắp tới (tính cả hôm nay) theo tôn giáo, hoặc null. Mặc định Phật giáo (trang chùa).
 * Tìm trong 120 ngày vì lễ Công giáo có lúc cách nhau hơn 2 tháng (15/8 tới 1/11).
 */
export function nextObservance(now: Date = new Date(), tonGiao: TonGiao = 'phat') {
  const s = todaySolar(now);
  const list = leSapToi(s, 120, tonGiao);
  if (list.length === 0) return null;
  const first = list[0];
  const days =
    Math.round(
      (Date.UTC(first.solar.year, first.solar.month - 1, first.solar.day) -
        Date.UTC(s.year, s.month - 1, s.day)) /
        86400000,
    );
  const observances = first.le.map((l) => ({ id: l.id, nameVi: l.tenGoc, kind: l.hangThang ? 'monthly' : 'annual' }));
  return { solar: first.solar, lunar: first.lunar, observances, days };
}

export function monthName(m: number) {
  return `tháng ${m}`;
}

/** "20:00" -> "8:00 PM" */
export function fmt12(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${ap}`;
}
