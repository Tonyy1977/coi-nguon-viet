import { addDays, lunarToSolar, solarToLunar } from '@chua/lunar';
import { fmtSolar, gioSapToi } from './gio';
import { TEMPLES } from './mock';
import { leSapToi } from './ngayLe';
import { chuLanThu, suKienSapToi, tieuDeSuKien } from './suKien';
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
  const add = (when: Date, title: string, body: string, url?: string) => {
    if (when.getTime() > now.getTime()) mot.push({ when, title, body, ...(url ? { url } : null) });
  };

  // Mùng 1, Rằm và ngày lễ: nhắc 7:00 tối hôm trước. Nhắc 1 lần dù theo dõi nhiều chùa. Lễ theo tôn giáo đã chọn (ngayLe.ts):
  // Công giáo không có mùng 1, Rằm, lễ Phật; có lễ Công giáo và lễ chung (Tết, Giỗ Tổ, Trung Thu).
  if (state.notif.mung1Ram || state.notif.ngayVia) {
    for (const o of leSapToi(today, 60, state.tonGiao ?? 'khong', false)) {
      for (const le of o.le) {
        if (le.hangThang ? !state.notif.mung1Ram : !state.notif.ngayVia) continue;
        add(at(addDays(o.solar, -1), 19), `Mai là ${le.tenGoc}`, `${fmtSolar(o.solar)} (dương lịch)`);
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

  // Sinh nhật, kỷ niệm cưới, sự kiện khác: như giỗ, trước 1 tuần lúc 9:00 và sáng hôm đó lúc 7:00. Bấm vào mở tab Lịch âm.
  for (const e of state.suKien ?? []) {
    const toi = suKienSapToi(e, today);
    if (!toi) continue;
    const ten = tieuDeSuKien(e);
    const chu = e.loai === 'khac' ? ten : ten.charAt(0).toLowerCase() + ten.slice(1);
    const lan = chuLanThu(e.loai, toi.lanThu);
    if (e.nhacTruoc) add(at(addDays(toi.solar, -7), 9), e.loai === 'khac' ? `Còn 1 tuần nữa: ${chu}` : `Còn 1 tuần nữa là ${chu}`, fmtSolar(toi.solar), '/lich');
    if (e.nhacSang) {
      const body = lan ? lan.charAt(0).toUpperCase() + lan.slice(1) : fmtSolar(toi.solar);
      add(at(toi.solar, 7), e.loai === 'khac' ? `Hôm nay: ${chu}` : `Hôm nay ${chu}`, body, '/lich');
    }
  }

  // Bàn Thần Tài, Ông Táo (Khoa chốt 29/11/2026): chỉ khi đã bật, và không nhắc khi chọn Công giáo (không có hai bàn này).
  // Bấm vào thông báo: mở Thờ phụng đúng bàn đó.
  if (state.tonGiao !== 'cong') {
    const TT = '/ban-tho?ban=than-tai';
    if (state.notif.thanTai) {
      // sáng mùng 2 và 16 âm lịch hàng tháng (cả tháng nhuận), 7:00
      for (let i = 0; i <= 60; i++) {
        const d = addDays(today, i);
        const l = solarToLunar(d.day, d.month, d.year);
        if (l.day === 2 || l.day === 16) {
          add(at(d, 7), `Hôm nay ${l.day === 2 ? 'mùng 2' : 'ngày 16'} âm lịch: cúng Thần Tài`, 'Thắp hương bàn Thần Tài, Thổ Địa', TT);
        }
      }
    }
    // ngày lễ hằng năm, nhắc 19:00 tối hôm trước như ngày vía: vía Thần Tài mùng 10 tháng Giêng, ông Công ông Táo 23 tháng Chạp
    const homNay = solarToLunar(today.day, today.month, today.year);
    const hangNam: [boolean, number, number, string, string][] = [
      [state.notif.thanTai, 10, 1, 'Mai là vía Thần Tài (mùng 10 tháng Giêng)', TT],
      [state.notif.ongTao, 23, 12, 'Mai 23 tháng Chạp: cúng ông Công ông Táo', '/ban-tho?ban=ong-tao'],
    ];
    for (const [bat, day, month, title, url] of hangNam) {
      if (!bat) continue;
      for (const year of [homNay.year - 1, homNay.year, homNay.year + 1]) {
        const d = lunarToSolar({ day, month, year, leap: false });
        if (d) add(at(addDays(d, -1), 19), title, `${fmtSolar(d)} (dương lịch)`, url);
      }
    }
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
