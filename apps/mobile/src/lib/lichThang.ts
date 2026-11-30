import { type LunarDate, type SolarDate, TIET_KHI, addDays, jdFromSolar, solarToLunar, tietKhi } from '@chua/lunar';
import { fmtSolar, solarOfGio } from './gio';
import type { Gio } from './gio';
import { type SuKien, tieuDeSuKien } from './suKien';

/** Tab Lịch âm kiểu lịch bloc (phác hoạ của Khoa 29/11/2026): ô lịch tháng, thẻ ngày, câu ca dao, tiết khí. Hàm thuần, có test. */

export const THU_NGAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const THU = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
/** 0 = thứ Hai ... 6 = Chủ nhật */
export const thuCua = (d: SolarDate) => jdFromSolar(d.day, d.month, d.year) % 7;
export const tenThu = (d: SolarDate) => THU[thuCua(d)];
export const cungNgay = (a: SolarDate, b: SolarDate) => a.day === b.day && a.month === b.month && a.year === b.year;

const laNamNhuan = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const soNgayTrongThang = (thang: number, nam: number) =>
  thang === 2 ? (laNamNhuan(nam) ? 29 : 28) : [4, 6, 9, 11].includes(thang) ? 30 : 31;

/** "T4, 09/12/2026" (coNam = false: "T4, 09/12") */
export const ngayNgan = (d: SolarDate, coNam = true) => `${THU_NGAN[thuCua(d)]}, ${coNam ? fmtSolar(d) : fmtSolar(d).slice(0, 5)}`;

export interface ONgay {
  solar: SolarDate;
  lunar: LunarDate;
  /** Số âm dưới số dương: mùng 1 ghi kèm tháng ("1/10", tháng nhuận "1/6N") */
  chuAm: string;
  chuNhat: boolean;
  mung1: boolean;
  ram: boolean;
}

/** Ô lịch một tháng dương: các tuần, mỗi tuần 7 ô từ thứ Hai tới Chủ nhật, ô ngoài tháng là null. */
export function oLichThang(thang: number, nam: number): (ONgay | null)[][] {
  const tuan: (ONgay | null)[][] = [];
  let hang: (ONgay | null)[] = Array(thuCua({ day: 1, month: thang, year: nam })).fill(null);
  for (let day = 1; day <= soNgayTrongThang(thang, nam); day += 1) {
    const solar = { day, month: thang, year: nam };
    const lunar = solarToLunar(day, thang, nam);
    const chuAm = lunar.day === 1 ? `1/${lunar.month}${lunar.leap ? 'N' : ''}` : String(lunar.day);
    hang.push({ solar, lunar, chuAm, chuNhat: hang.length === 6, mung1: lunar.day === 1, ram: lunar.day === 15 });
    if (hang.length === 7) {
      tuan.push(hang);
      hang = [];
    }
  }
  if (hang.length > 0) tuan.push([...hang, ...Array(7 - hang.length).fill(null)]);
  return tuan;
}

/** Tháng trước / sau */
export const doiThang = (thang: number, nam: number, buoc: number) => {
  const t = thang - 1 + buoc;
  return { thang: ((t % 12) + 12) % 12 + 1, nam: nam + Math.floor(t / 12) };
};

/** Các ngày trong tháng dương có giỗ / sự kiện gia đình: ngày → tiêu đề ("Giỗ Ông nội", "Sinh nhật Má"). */
export function giaDinhTrongThang(gio: Gio[], suKien: SuKien[], thang: number, nam: number): Map<number, string[]> {
  const out = new Map<number, string[]>();
  const them = (s: SolarDate | null, ten: string) => {
    if (s && s.month === thang && s.year === nam) out.set(s.day, [...(out.get(s.day) ?? []), ten]);
  };
  const namAm = [...new Set([solarToLunar(1, thang, nam).year, solarToLunar(soNgayTrongThang(thang, nam), thang, nam).year])];
  for (const g of gio) for (const y of namAm) them(solarOfGio(g.ngay, g.thang, y), `Giỗ ${g.ten}`);
  for (const e of suKien) {
    if (e.lich === 'am') for (const y of namAm) them(solarOfGio(e.ngay, e.thang, y), tieuDeSuKien(e));
    else if (e.thang === thang) them({ day: e.thang === 2 && e.ngay === 29 && !laNamNhuan(nam) ? 28 : e.ngay, month: thang, year: nam }, tieuDeSuKien(e));
  }
  return out;
}

/** Nghĩa của 24 tiết khí (theo cách gọi quen thuộc trong lịch Việt), thêm vài ghi chú. */
export const Y_TIET_KHI: Record<string, string> = {
  'Tiểu Hàn': 'Rét nhẹ',
  'Đại Hàn': 'Rét đậm',
  'Lập Xuân': 'Bắt đầu mùa xuân',
  'Vũ Thủy': 'Mưa ẩm',
  'Kinh Trập': 'Sâu nở',
  'Xuân Phân': 'Giữa mùa xuân, ngày và đêm dài bằng nhau',
  'Thanh Minh': 'Trời trong sáng, dịp tảo mộ',
  'Cốc Vũ': 'Mưa rào',
  'Lập Hạ': 'Bắt đầu mùa hè',
  'Tiểu Mãn': 'Lũ nhỏ, duối vàng',
  'Mang Chủng': 'Chòm sao Tua Rua mọc',
  'Hạ Chí': 'Giữa mùa hè, ngày dài nhất năm',
  'Tiểu Thử': 'Nắng nhẹ',
  'Đại Thử': 'Nóng oi',
  'Lập Thu': 'Bắt đầu mùa thu',
  'Xử Thử': 'Mưa ngâu',
  'Bạch Lộ': 'Nắng nhạt',
  'Thu Phân': 'Giữa mùa thu, ngày và đêm dài bằng nhau',
  'Hàn Lộ': 'Sương lạnh',
  'Sương Giáng': 'Sương xuống',
  'Lập Đông': 'Bắt đầu mùa đông',
  'Tiểu Tuyết': 'Tuyết nhỏ',
  'Đại Tuyết': 'Tuyết dày',
  'Đông Chí': 'Giữa mùa đông, đêm dài nhất năm',
};

export const tenTietKhi = (d: SolarDate) => TIET_KHI[tietKhi(d)];

/** Tiết đang là vào ngày d: tên, ngày bắt đầu, và tiết kế tiếp (tên, ngày bắt đầu). Mỗi tiết dài 14–16 ngày. */
export function tietHienTai(d: SolarDate): { ten: string; batDau: SolarDate; sau: { ten: string; batDau: SolarDate } } {
  const t = tietKhi(d);
  let dau = d;
  while (tietKhi(addDays(dau, -1)) === t) dau = addDays(dau, -1);
  let cuoi = d;
  while (tietKhi(addDays(cuoi, 1)) === t) cuoi = addDays(cuoi, 1);
  const batDauSau = addDays(cuoi, 1);
  return { ten: TIET_KHI[t], batDau: dau, sau: { ten: TIET_KHI[tietKhi(batDauSau)], batDau: batDauSau } };
}

/**
 * Câu ca dao, tục ngữ về cội nguồn, gia đình, hiếu nghĩa (dân gian), mỗi ngày một câu như tờ lịch bloc.
 * Câu lục bát xuống dòng giữa hai câu.
 */
export const CA_DAO = [
  'Có cội mới có cây, có nguồn mới có nước.',
  'Uống nước nhớ nguồn.',
  'Ăn quả nhớ kẻ trồng cây.',
  'Chim có tổ, người có tông.',
  'Con người có tổ có tông,\nNhư cây có cội, như sông có nguồn.',
  'Cây có cội, nước có nguồn.',
  'Công cha như núi Thái Sơn,\nNghĩa mẹ như nước trong nguồn chảy ra.',
  'Một lòng thờ mẹ kính cha,\nCho tròn chữ hiếu mới là đạo con.',
  'Lá rụng về cội.',
  'Máu chảy ruột mềm.',
  'Một giọt máu đào hơn ao nước lã.',
  'Anh em như thể tay chân.',
  'Chị ngã em nâng.',
  'Lá lành đùm lá rách.',
  'Thương người như thể thương thân.',
  'Bầu ơi thương lấy bí cùng,\nTuy rằng khác giống nhưng chung một giàn.',
  'Nhiễu điều phủ lấy giá gương,\nNgười trong một nước phải thương nhau cùng.',
  'Một cây làm chẳng nên non,\nBa cây chụm lại nên hòn núi cao.',
  'Dù ai đi ngược về xuôi,\nNhớ ngày Giỗ Tổ mùng mười tháng ba.',
  'Ngó lên nuộc lạt mái nhà,\nBao nhiêu nuộc lạt nhớ ông bà bấy nhiêu.',
  'Cơm cha, áo mẹ, chữ thầy,\nGắng công mà học có ngày thành danh.',
  'Tu đâu cho bằng tu nhà,\nThờ cha kính mẹ mới là chân tu.',
  'Đói lòng ăn hạt chà là,\nĐể cơm nuôi mẹ, mẹ già yếu răng.',
  'Con có cha như nhà có nóc.',
  'Tre già măng mọc.',
  'Ăn quả nhớ kẻ trồng cây,\nĂn khoai nhớ kẻ cho dây mà trồng.',
  'Uống nước nhớ người đào giếng.',
  'Gà cùng một mẹ chớ hoài đá nhau.',
  'Thuận vợ thuận chồng, tát biển Đông cũng cạn.',
  'Ở hiền gặp lành.',
  'Lời chào cao hơn mâm cỗ.',
  'Đói cho sạch, rách cho thơm.',
  'Một miếng khi đói bằng một gói khi no.',
  'Có công mài sắt, có ngày nên kim.',
  'Kính già, già để tuổi cho.',
  'Con hơn cha là nhà có phúc.',
  'Ai ơi bưng bát cơm đầy,\nDẻo thơm một hạt, đắng cay muôn phần.',
  'Uốn cây từ thuở còn non,\nDạy con từ thuở con còn bi bô.',
  'Cây xanh thì lá cũng xanh,\nCha mẹ hiền lành để đức cho con.',
  'Mẹ già như chuối ba hương,\nNhư xôi nếp một, như đường mía lau.',
  'Chiều chiều ra đứng ngõ sau,\nTrông về quê mẹ ruột đau chín chiều.',
  'Không thầy đố mày làm nên.',
  'Tôn sư trọng đạo.',
  'Một điều nhịn, chín điều lành.',
  'Môi hở răng lạnh.',
  'Nước chảy đá mòn.',
  'Tốt gỗ hơn tốt nước sơn.',
  'Ăn vóc học hay.',
  'Một con ngựa đau, cả tàu bỏ cỏ.',
];

/** Câu của ngày: theo số ngày Julian, mỗi ngày một câu, hết vòng thì lặp lại. */
export const caDaoCuaNgay = (d: SolarDate) => CA_DAO[jdFromSolar(d.day, d.month, d.year) % CA_DAO.length];
