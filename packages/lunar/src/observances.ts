import { addDays, LunarDate, SolarDate, solarToLunar, VN_TZ } from './lunar';

export type ObservanceKind = 'monthly' | 'annual';

export interface Observance {
  id: string;
  nameVi: string;
  nameEn: string;
  /** Ngày âm lịch (1..30) */
  lunarDay: number;
  /** Tháng âm lịch (1..12). Bỏ trống với ngày lễ lặp hằng tháng. */
  lunarMonth?: number;
  kind: ObservanceKind;
}

/**
 * Các ngày lễ thông dụng trong Phật giáo Việt Nam, dùng làm mặc định chung.
 *
 * Lưu ý: đây là danh sách tham khảo. Mỗi chùa có thể tổ chức lễ theo truyền
 * thống riêng, nên lịch riêng của chùa (bảng schedules) luôn được ưu tiên.
 * Cần nhờ một vị trong ban hộ tự xác nhận lại trước khi phát hành.
 */
export const OBSERVANCES: Observance[] = [
  { id: 'mung-1', nameVi: 'Mùng 1', nameEn: 'New moon day', lunarDay: 1, kind: 'monthly' },
  { id: 'ram', nameVi: 'Rằm', nameEn: 'Full moon day', lunarDay: 15, kind: 'monthly' },

  { id: 'tet', nameVi: 'Tết Nguyên Đán', nameEn: 'Lunar New Year', lunarDay: 1, lunarMonth: 1, kind: 'annual' },
  { id: 'thuong-nguyen', nameVi: 'Rằm tháng Giêng (Thượng nguyên)', nameEn: 'First full moon of the year', lunarDay: 15, lunarMonth: 1, kind: 'annual' },
  { id: 'phat-niet-ban', nameVi: 'Phật nhập Niết bàn', nameEn: 'Parinirvana Day', lunarDay: 15, lunarMonth: 2, kind: 'annual' },
  { id: 'quan-am-dan-sinh', nameVi: 'Vía Quan Thế Âm đản sinh', nameEn: 'Avalokiteshvara birthday', lunarDay: 19, lunarMonth: 2, kind: 'annual' },
  { id: 'phat-dan', nameVi: 'Phật Đản', nameEn: 'Vesak (Buddha birthday)', lunarDay: 15, lunarMonth: 4, kind: 'annual' },
  { id: 'quan-am-thanh-dao', nameVi: 'Vía Quan Thế Âm thành đạo', nameEn: 'Avalokiteshvara enlightenment', lunarDay: 19, lunarMonth: 6, kind: 'annual' },
  { id: 'vu-lan', nameVi: 'Vu Lan', nameEn: 'Ullambana (Vu Lan)', lunarDay: 15, lunarMonth: 7, kind: 'annual' },
  { id: 'quan-am-xuat-gia', nameVi: 'Vía Quan Thế Âm xuất gia', nameEn: 'Avalokiteshvara renunciation', lunarDay: 19, lunarMonth: 9, kind: 'annual' },
  { id: 'phat-a-di-da', nameVi: 'Vía Phật A Di Đà', nameEn: 'Amitabha Buddha day', lunarDay: 17, lunarMonth: 11, kind: 'annual' },
  { id: 'phat-thanh-dao', nameVi: 'Phật thành đạo', nameEn: 'Bodhi Day', lunarDay: 8, lunarMonth: 12, kind: 'annual' },
];

/** Các ngày lễ rơi vào một ngày âm lịch. Lễ hằng năm chỉ tính cho tháng thường (không nhuận). */
export function observancesOn(lunar: LunarDate): Observance[] {
  return OBSERVANCES.filter((o) => {
    if (o.lunarDay !== lunar.day) {
      return false;
    }
    if (o.kind === 'monthly') {
      return true;
    }
    return !lunar.leap && o.lunarMonth === lunar.month;
  });
}

export interface UpcomingObservance {
  solar: SolarDate;
  lunar: LunarDate;
  observances: Observance[];
}

/**
 * Liệt kê các ngày lễ trong `daysAhead` ngày tới, tính cả ngày bắt đầu (from).
 * Kết quả sắp xếp theo thời gian.
 */
export function upcomingObservances(
  from: SolarDate,
  daysAhead: number,
  tz: number = VN_TZ,
): UpcomingObservance[] {
  const result: UpcomingObservance[] = [];
  for (let i = 0; i <= daysAhead; i += 1) {
    const solar = addDays(from, i);
    const lunar = solarToLunar(solar.day, solar.month, solar.year, tz);
    const observances = observancesOn(lunar);
    if (observances.length > 0) {
      result.push({ solar, lunar, observances });
    }
  }
  return result;
}
