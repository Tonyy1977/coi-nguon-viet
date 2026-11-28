import { SolarDate, canChiYear, solarToLunar, upcomingObservances } from '@chua/lunar';

export function todaySolar(now: Date = new Date()): SolarDate {
  return { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
}

export function lunarToday(now: Date = new Date()) {
  const s = todaySolar(now);
  const l = solarToLunar(s.day, s.month, s.year);
  return { solar: s, lunar: l, canChi: canChiYear(l.year) };
}

/** Ngày lễ gần nhất sắp tới (tính cả hôm nay), hoặc null. */
export function nextObservance(now: Date = new Date()) {
  const s = todaySolar(now);
  const list = upcomingObservances(s, 45);
  if (list.length === 0) return null;
  const first = list[0];
  const days =
    Math.round(
      (Date.UTC(first.solar.year, first.solar.month - 1, first.solar.day) -
        Date.UTC(s.year, s.month - 1, s.day)) /
        86400000,
    );
  return { ...first, days };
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
