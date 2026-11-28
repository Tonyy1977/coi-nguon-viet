import { solarToLunar } from '@chua/lunar';
import { Gio, gioSapToi } from './gio';
import { lunarToday, todaySolar } from './time';
import type { TonGiao } from './tonGiao';
import { GiaChu, VanKhanDoc, VanKhanId, VanKhanRieng, fillRieng, fillVanKhan } from './vankhan';

/** Cỡ chữ khi đọc văn khấn (A−/A+). */
export const KHAN_SIZES = [18, 20, 23, 27, 32];

export interface DocArgs {
  id: VanKhanId | 'rieng';
  giaChu: GiaChu;
  gio: Gio[];
  vanKhanRieng: VanKhanRieng[];
  /** Cho bài giỗ: giỗ nào */
  gioId?: string;
  /** Cho bài tự soạn: bài nào */
  riengId?: string;
  /** Tôn giáo của gia đình (mặc định Phật giáo) */
  tonGiao?: TonGiao;
  now?: Date;
}

/** Dựng nội dung văn khấn đã điền sẵn. Dùng chung cho màn đọc và bảng lời khấn trên Bàn thờ. */
export function docFor(a: DocArgs): VanKhanDoc {
  const now = a.now ?? new Date();
  const today = todaySolar(now);
  const homNay = lunarToday(now).lunar;
  const lunarHomNay = { day: homNay.day, month: homNay.month, year: homNay.year };

  if (a.id === 'rieng') {
    const r = a.vanKhanRieng.find((x) => x.id === a.riengId);
    return r
      ? fillRieng(r, { giaChu: a.giaChu, lunar: lunarHomNay })
      : { title: 'Bài của tôi', paragraphs: ['Bài này không còn nữa.'], missing: [] };
  }

  if (a.id === 'gio') {
    const g = a.gioId ? a.gio.find((x) => x.id === a.gioId) : undefined;
    if (g) {
      const toi = gioSapToi(g, today);
      const l = toi ? solarToLunar(toi.solar.day, toi.solar.month, toi.solar.year) : homNay;
      return fillVanKhan('gio', {
        giaChu: a.giaChu,
        tonGiao: a.tonGiao,
        solar: toi ? toi.solar : today,
        lunar: { day: l.day, month: l.month, year: l.year },
        nguoiMat: g.tenDayDu?.trim() || g.ten,
        xung: g.xung,
        lanThu: toi?.lanThu,
        namSinh: g.namSinh,
        namMat: g.namMat,
      });
    }
  }
  return fillVanKhan(a.id, { giaChu: a.giaChu, lunar: lunarHomNay, tonGiao: a.tonGiao, solar: today });
}
