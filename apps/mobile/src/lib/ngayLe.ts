import { type LunarDate, type SolarDate, addDays, jdFromSolar, observancesOn, solarFromJd, solarToLunar } from '@chua/lunar';
import type { TonGiao } from './tonGiao';

/**
 * Ngày lễ theo tôn giáo (Khoa chốt 29/11/2026): Phật giáo thấy lễ Phật và lễ chung, Công giáo thấy lễ Công giáo và lễ chung,
 * Khác thấy cả hai. Lễ Phật giáo (kể cả mùng 1, Rằm) lấy từ packages/lunar; lễ chung và lễ Công giáo ở đây.
 * Lễ Công giáo theo lịch Phụng vụ Việt Nam: Hiển Linh, Thăng Thiên, Mình Máu Thánh Chúa mừng vào Chúa nhật
 * (Quy luật tổng quát về năm phụng vụ, số 7; đối chiếu lịch Phụng vụ Việt Nam 2026 trên gcatholic.org).
 */
export type NhomLe = 'phat' | 'cong' | 'chung';

export interface Le {
  id: string;
  /** Tên hiện ra, lễ hằng tháng ghi kèm tháng âm: "Rằm tháng 11" */
  ten: string;
  /** Tên gốc, lễ hằng tháng là "Mùng 1" / "Rằm" */
  tenGoc: string;
  nhom: NhomLe;
  /** Mùng 1, Rằm */
  hangThang: boolean;
  /** Lễ tính theo ngày âm (Tết, Vu Lan, Trung Thu...) */
  amLich: boolean;
}

export interface NgayCoLe {
  solar: SolarDate;
  lunar: LunarDate;
  le: Le[];
}

/** Lễ chung của người Việt theo ngày âm, mọi tôn giáo đều thấy. Tết Nguyên Đán lấy từ packages/lunar. */
const LE_CHUNG_AM = [
  { id: 'gio-to', ten: 'Giỗ Tổ Hùng Vương', ngay: 10, thang: 3 },
  { id: 'trung-thu', ten: 'Tết Trung Thu', ngay: 15, thang: 8 },
];
/** Lễ Công giáo theo ngày âm: mồng Hai Tết kính nhớ tổ tiên (Sách lễ Rôma, phần riêng Việt Nam). */
const LE_CONG_AM = [{ id: 'kinh-nho-to-tien', ten: 'Kính nhớ Tổ tiên và Ông bà Cha mẹ', ngay: 2, thang: 1 }];

/** Chúa nhật Phục Sinh theo lịch Gregory (thuật toán Meeus/Jones/Butcher). */
export function phucSinh(nam: number): SolarDate {
  const a = nam % 19;
  const b = Math.floor(nam / 100);
  const c = nam % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const thang = Math.floor((h + l - 7 * m + 114) / 31);
  const ngay = ((h + l - 7 * m + 114) % 31) + 1;
  return { day: ngay, month: thang, year: nam };
}

/** JDN % 7: 0 = thứ Hai, 6 = Chủ nhật */
const laChuNhat = (jd: number) => jd % 7 === 6;
/** Chúa nhật đầu tiên từ ngày jd trở đi */
const chuNhatTu = (jd: number) => jd + ((6 - (jd % 7) + 7) % 7);

const congGiaoCache = new Map<number, Map<number, Le[]>>();

/** Lễ Công giáo trong một năm dương, theo số ngày Julian. */
function leCongGiaoNam(nam: number): Map<number, Le[]> {
  const co = congGiaoCache.get(nam);
  if (co) return co;
  const out = new Map<number, Le[]>();
  const them = (jd: number, id: string, ten: string) =>
    out.set(jd, [...(out.get(jd) ?? []), { id, ten, tenGoc: ten, nhom: 'cong', hangThang: false, amLich: false }]);
  const jd = (d: number, m: number) => jdFromSolar(d, m, nam);
  const ps = jd(phucSinh(nam).day, phucSinh(nam).month);
  const leLa = ps - 7;

  them(jd(1, 1), 'me-thien-chua', 'Thánh Maria, Đức Mẹ Chúa Trời');
  them(chuNhatTu(jd(2, 1)), 'hien-linh', 'Lễ Chúa Hiển Linh'); // Chúa nhật từ 2 đến 8 tháng Giêng
  them(ps - 46, 'le-tro', 'Thứ Tư Lễ Tro');
  // Thánh Giuse 19/3: rơi vào Tuần Thánh thì mừng sớm vào thứ Bảy trước Chúa nhật Lễ Lá; rơi vào Chúa nhật Mùa Chay thì dời sang thứ Hai
  let giuse = jd(19, 3);
  if (giuse >= leLa && giuse < ps) giuse = leLa - 1;
  else if (laChuNhat(giuse)) giuse += 1;
  them(giuse, 'giuse', 'Thánh Giuse, Bạn trăm năm Đức Maria');
  // Truyền Tin 25/3: rơi vào Tuần Thánh hay tuần Bát nhật Phục Sinh thì dời sang thứ Hai sau Chúa nhật II Phục Sinh; Chúa nhật Mùa Chay thì thứ Hai
  let truyenTin = jd(25, 3);
  if (truyenTin >= leLa && truyenTin <= ps + 7) truyenTin = ps + 8;
  else if (laChuNhat(truyenTin)) truyenTin += 1;
  them(truyenTin, 'truyen-tin', 'Lễ Truyền Tin');
  them(leLa, 'le-la', 'Chúa nhật Lễ Lá');
  them(ps - 2, 'thu-sau-tuan-thanh', 'Thứ Sáu Tuần Thánh');
  them(ps, 'phuc-sinh', 'Lễ Phục Sinh');
  them(ps + 42, 'thang-thien', 'Lễ Thăng Thiên'); // Việt Nam: Chúa nhật VII Phục Sinh
  them(ps + 49, 'hien-xuong', 'Lễ Chúa Thánh Thần Hiện Xuống');
  them(ps + 63, 'minh-mau-thanh', 'Lễ Mình Máu Thánh Chúa'); // Việt Nam: Chúa nhật sau Chúa Ba Ngôi
  them(jd(29, 6), 'phero-phaolo', 'Thánh Phêrô và Thánh Phaolô');
  them(jd(15, 8), 'duc-me-len-troi', 'Đức Mẹ Lên Trời');
  them(jd(1, 11), 'cac-thanh', 'Các Thánh Nam Nữ');
  them(jd(2, 11), 'cac-dang', 'Cầu cho các tín hữu đã qua đời');
  const muaVong = chuNhatTu(jd(27, 11)); // Chúa nhật từ 27/11 đến 3/12
  them(muaVong - 7, 'kito-vua', 'Lễ Chúa Kitô Vua');
  them(jd(24, 11), 'tu-dao-vn', 'Các Thánh Tử Đạo Việt Nam');
  them(muaVong, 'mua-vong', 'Chúa nhật I Mùa Vọng');
  // Vô Nhiễm 8/12 rơi vào Chúa nhật Mùa Vọng thì dời sang thứ Hai
  const voNhiem = jd(8, 12);
  them(laChuNhat(voNhiem) ? voNhiem + 1 : voNhiem, 'vo-nhiem', 'Đức Mẹ Vô Nhiễm Nguyên Tội');
  them(jd(25, 12), 'giang-sinh', 'Lễ Giáng Sinh');
  // Thánh Gia Thất: Chúa nhật trong tuần Bát nhật Giáng Sinh, không có thì 30/12
  const thanhGia = chuNhatTu(jd(26, 12));
  them(thanhGia <= jd(31, 12) ? thanhGia : jd(30, 12), 'thanh-gia', 'Lễ Thánh Gia Thất');

  congGiaoCache.set(nam, out);
  return out;
}

const thayNhom = (nhom: NhomLe, tonGiao: TonGiao) => tonGiao === 'khong' || nhom === 'chung' || nhom === tonGiao;

/**
 * Các lễ trong một ngày dương theo tôn giáo. `gop`: bỏ "Mùng 1 / Rằm tháng X" khi cùng ngày đã có lễ âm lịch lớn
 * (Tết, Vu Lan, Trung Thu...) để danh sách khỏi lặp; lịch nhắc dùng gop = false vì mùng 1, Rằm có công tắc riêng.
 */
export function leTrongNgay(solar: SolarDate, tonGiao: TonGiao, gop = true): Le[] {
  const lunar = solarToLunar(solar.day, solar.month, solar.year);
  const thang = `tháng ${lunar.month}${lunar.leap ? ' nhuận' : ''}`;
  const ds: Le[] = [];
  for (const o of observancesOn(lunar)) {
    const hangThang = o.kind === 'monthly';
    ds.push({
      id: o.id,
      ten: hangThang ? `${o.nameVi} ${thang}` : o.nameVi,
      tenGoc: o.nameVi,
      nhom: o.id === 'tet' ? 'chung' : 'phat',
      hangThang,
      amLich: true,
    });
  }
  if (!lunar.leap) {
    for (const [nhom, list] of [['chung', LE_CHUNG_AM], ['cong', LE_CONG_AM]] as const) {
      for (const l of list) {
        if (l.ngay === lunar.day && l.thang === lunar.month) ds.push({ id: l.id, ten: l.ten, tenGoc: l.ten, nhom, hangThang: false, amLich: true });
      }
    }
  }
  ds.push(...(leCongGiaoNam(solar.year).get(jdFromSolar(solar.day, solar.month, solar.year)) ?? []));
  const thay = ds.filter((l) => thayNhom(l.nhom, tonGiao));
  if (gop && thay.some((l) => l.amLich && !l.hangThang)) return thay.filter((l) => !l.hangThang);
  return thay;
}

/** Các ngày có lễ trong `soNgay` ngày tới (tính cả hôm nay), theo thứ tự ngày. */
export function leSapToi(tu: SolarDate, soNgay: number, tonGiao: TonGiao, gop = true): NgayCoLe[] {
  const out: NgayCoLe[] = [];
  for (let i = 0; i <= soNgay; i += 1) {
    const solar = addDays(tu, i);
    const le = leTrongNgay(solar, tonGiao, gop);
    if (le.length > 0) out.push({ solar, lunar: solarToLunar(solar.day, solar.month, solar.year), le });
  }
  return out;
}

/** Dùng cho test: ngày dương của một lễ Công giáo trong năm. */
export function ngayLeCongGiao(nam: number, id: string): SolarDate | null {
  for (const [jd, ds] of leCongGiaoNam(nam)) if (ds.some((l) => l.id === id)) return solarFromJd(jd);
  return null;
}
