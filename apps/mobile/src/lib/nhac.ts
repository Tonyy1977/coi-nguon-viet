import { addDays, upcomingObservances } from '@chua/lunar';
import { fmtSolar, gioSapToi } from './gio';
import { TEMPLES } from './mock';
import type { AppState } from './store';
import { todaySolar } from './time';

/** Một lần nhắc vào giờ cố định (giờ trên máy). `url`: bấm vào thông báo thì mở màn này trong app (không có thì mở trang chủ). */
export type Nhac = { when: Date; title: string; body: string; url?: string };
/** Nhắc lặp lại mỗi ngày vào giờ:phút này (giờ trên máy). */
export type NhacHangNgay = { hour: number; minute: number; title: string; body: string; url?: string };

function at(d: { day: number; month: number; year: number }, hour: number, minute = 0) {
  return new Date(d.year, d.month - 1, d.day, hour, minute, 0, 0);
}

/**
 * Lịch nhắc theo cài đặt hiện tại, dùng chung cho app (nhắc ngay trên máy) và bản web (gửi lên máy chủ nhắc).
 * Chỉ lấy các lần nhắc còn ở sau `now`.
 */
export function lichNhac(state: AppState, now: Date): { mot: Nhac[]; hangNgay: NhacHangNgay[] } {
  const today = todaySolar(now);
  const mot: Nhac[] = [];
  const add = (when: Date, title: string, body: string) => {
    if (when.getTime() > now.getTime()) mot.push({ when, title, body });
  };

  // Mùng 1, Rằm và ngày vía: nhắc 7:00 tối hôm trước. Nhắc 1 lần dù theo dõi nhiều chùa.
  if (state.notif.mung1Ram || state.notif.ngayVia) {
    for (const o of upcomingObservances(today, 60)) {
      for (const ob of o.observances) {
        const monthly = ob.kind === 'monthly';
        if (monthly ? !state.notif.mung1Ram : !state.notif.ngayVia) continue;
        add(at(addDays(o.solar, -1), 19), `Mai là ${ob.nameVi}`, `${fmtSolar(o.solar)} (dương lịch)`);
      }
    }
  }

  // Ngày giỗ: trước 1 tuần (7 ngày) lúc 9:00 và sáng hôm đó lúc 7:00.
  for (const g of state.gio) {
    const toi = gioSapToi(g, today);
    if (!toi) continue;
    if (g.nhacTruoc) add(at(addDays(toi.solar, -7), 9), `Còn 1 tuần nữa là giỗ ${g.ten}`, fmtSolar(toi.solar));
    if (g.nhacSang) add(at(toi.solar, 7), `Hôm nay giỗ ${g.ten}`, `${g.ngay}/${g.thang} âm lịch`);
  }

  // Tụng kinh buổi tối của chùa đã theo dõi: nhắc 15 phút trước, lặp hằng ngày.
  const hangNgay: NhacHangNgay[] = [];
  if (state.notif.tungToi) {
    for (const t of TEMPLES.filter((x) => state.follows.includes(x.id) && !state.muted.includes(x.id))) {
      const [h, m] = t.tungGio.split(':').map(Number);
      const total = h * 60 + m - 15;
      // bấm vào thông báo: vào thẳng Phật đường của chùa đó (Khoa chốt 29/11/2026)
      hangNgay.push({
        hour: Math.floor(total / 60),
        minute: total % 60,
        title: `${t.name} sắp tụng kinh`,
        body: `${t.tungGio} · vào Phật đường`,
        url: `/phong-tung?id=${t.id}`,
      });
    }
  }
  return { mot, hangNgay };
}

/** Trải nhắc hằng ngày ra từng lần trong `days` ngày tới (bản web: máy chủ chỉ gửi theo giờ cố định). */
export function traiHangNgay(list: NhacHangNgay[], now: Date, days: number): Nhac[] {
  const out: Nhac[] = [];
  for (let d = 0; d <= days; d++) {
    for (const n of list) {
      const when = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, n.hour, n.minute, 0, 0);
      if (when.getTime() > now.getTime()) out.push({ when, title: n.title, body: n.body, ...(n.url ? { url: n.url } : null) });
    }
  }
  return out;
}
