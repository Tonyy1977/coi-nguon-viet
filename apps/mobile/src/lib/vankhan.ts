import { canChiYear } from '@chua/lunar';
import type { TonGiao } from './tonGiao';

/**
 * Văn khấn tự điền. Các bài là BẢN THAM KHẢO theo lối khấn quen thuộc của người Việt, chưa qua
 * thầy duyệt. Mỗi chùa, mỗi vùng có thể khác một chút: nên nhờ thầy ở chùa xem lại trước khi dùng rộng rãi.
 */

export type Xung = 'con' | 'cháu' | 'em' | 'tôi';
/** Các cách xưng khi khấn ông bà, tổ tiên, người đã khuất, theo thứ tự hiện trên màn hình. Trước Phật luôn xưng "con". */
export const XUNG: readonly Xung[] = ['con', 'cháu', 'em', 'tôi'];
/** Chữ hiện trên nút chọn xưng hô: viết hoa chữ đầu. */
export const tenXung = (x: Xung) => x.charAt(0).toUpperCase() + x.slice(1);

/** Thông tin gia chủ: nhập một lần, dùng cho mọi bài. Chỉ lưu trên máy. */
export interface GiaChu {
  hoTen: string;
  diaChi: string;
  xung: Xung;
}

/**
 * Bàn thờ trên: le-phat (Phật giáo), cau-nguyen (Công giáo), than-linh (Không: Ngũ Vị Gia Thần).
 * Gia tiên, giỗ: một bài cho mỗi tôn giáo (Công giáo là lời cầu nguyện, Không thì bỏ câu niệm Phật).
 * Các bài Công giáo và thần linh là bản tạm, Khoa sẽ sửa lại.
 */
export type VanKhanId = 'le-phat' | 'cau-nguyen' | 'than-linh' | 'gia-tien' | 'gio' | 'than-tai' | 'ong-tao';

export interface VanKhanInfo {
  id: VanKhanId;
  title: string;
  sub: string;
}

/** Đủ các bài (dùng cho test); màn hình dùng vanKhanCuaDao để lấy đúng bài theo tôn giáo. */
export const VAN_KHAN: VanKhanInfo[] = [
  { id: 'le-phat', title: 'Lễ Phật tại gia', sub: 'Mùng 1, Rằm, ngày vía' },
  { id: 'cau-nguyen', title: 'Cầu nguyện tại gia', sub: 'Trước bàn thờ Chúa, Đức Mẹ' },
  { id: 'than-linh', title: 'Khấn thần linh tại gia', sub: 'Ngũ Vị Gia Thần, Mùng 1, Rằm' },
  { id: 'gia-tien', title: 'Gia tiên Mùng 1, Rằm', sub: 'Dâng hương ông bà, tổ tiên' },
  { id: 'gio', title: 'Ngày giỗ', sub: 'Cúng giỗ người thân đã mất' },
  { id: 'than-tai', title: 'Thần Tài, Thổ Địa', sub: 'Mùng 2, 16, mùng 1, Rằm, vía Thần Tài' },
  { id: 'ong-tao', title: 'Ông Táo', sub: 'Mùng 1, Rằm, 23 tháng Chạp' },
];

/** Bài của bàn thờ trên theo tôn giáo. */
export const KHAN_TREN: Record<TonGiao, VanKhanId> = { phat: 'le-phat', cong: 'cau-nguyen', khong: 'than-linh' };

/** Các bài theo tôn giáo: bàn thờ trên, gia tiên, giỗ (tên bài Công giáo đổi cho hợp). */
export function vanKhanCuaDao(dao: TonGiao): VanKhanInfo[] {
  const tren = VAN_KHAN.find((v) => v.id === KHAN_TREN[dao])!;
  if (dao === 'cong') {
    return [
      tren,
      { id: 'gia-tien', title: 'Cầu cho ông bà', sub: 'Tưởng nhớ ông bà, tổ tiên' },
      { id: 'gio', title: 'Ngày giỗ', sub: 'Cầu nguyện cho người thân đã mất' },
    ];
  }
  // Thần Tài, Ông Táo: tín ngưỡng dân gian, Công giáo không thờ (không có hai bàn này ở Thờ phụng)
  return [tren, ...VAN_KHAN.filter((v) => v.id === 'gia-tien' || v.id === 'gio' || v.id === 'than-tai' || v.id === 'ong-tao')];
}

/** Tên chung của các bài: Công giáo gọi là lời nguyện. */
export const tenBaiKhan = (dao: TonGiao) => (dao === 'cong' ? 'Lời nguyện' : 'Văn khấn');

export const BLANK = '………………';

export interface VanKhanCtx {
  giaChu: GiaChu;
  /** Ngày âm lịch của buổi cúng (đã tính sẵn: hôm nay, hoặc ngày giỗ). */
  lunar: { day: number; month: number; year: number };
  /** Chỉ cho bài giỗ */
  nguoiMat?: string;
  /** Xưng hô riêng cho người này, nếu khác mặc định của gia chủ */
  xung?: Xung;
  lanThu?: number;
  /** Năm sinh / năm mất của người được giỗ, nếu biết (chỉ để điền vào bài giỗ) */
  namSinh?: number;
  namMat?: number;
  /** Tôn giáo của gia đình (mặc định Phật giáo) */
  tonGiao?: TonGiao;
  /** Ngày dương của buổi lễ (bài Công giáo ghi ngày dương trước, ngày âm sau) */
  solar?: { day: number; month: number; year: number };
}

export interface VanKhanDoc {
  title: string;
  paragraphs: string[];
  /** Các thông tin còn thiếu, để nhắc người dùng điền. */
  missing: string[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Loại ngày để ghi vào bài: mùng Một, Rằm, hoặc chung chung. */
function loaiNgay(day: number): string {
  if (day === 1) return 'mùng Một';
  if (day === 15) return 'Rằm';
  return 'lễ';
}

export function fillVanKhan(id: VanKhanId, ctx: VanKhanCtx): VanKhanDoc {
  const missing: string[] = [];
  const need = (v: string, label: string) => {
    const t = v.trim();
    if (!t) {
      if (!missing.includes(label)) missing.push(label);
      return BLANK;
    }
    return t;
  };

  const xung = ctx.xung ?? ctx.giaChu.xung ?? 'con';
  const X = cap(xung);
  const hoTen = need(ctx.giaChu.hoTen, 'họ tên của bạn');
  const diaChi = need(ctx.giaChu.diaChi, 'địa chỉ');
  const { day, month, year } = ctx.lunar;
  const ngayText = `Hôm nay là ngày ${day} tháng ${month} năm ${canChiYear(year)} (âm lịch)`;
  const tinChu = `Tín chủ ${xung} là ${hoTen}, ngụ tại ${diaChi}`;
  const amen = 'Nam mô A Di Đà Phật! (3 lần)';

  const dao: TonGiao = ctx.tonGiao ?? 'phat';
  const s = ctx.solar;
  const ngayDuong = s ? `ngày ${s.day} tháng ${s.month} năm ${s.year}` : `ngày ${day} tháng ${month} âm lịch`;
  const ngayCong = s ? `${ngayDuong} (nhằm ngày ${day} tháng ${month} âm lịch)` : ngayDuong;
  const DAU_THANH_GIA = 'Nhân danh Cha, và Con, và Thánh Thần. Amen.';
  const KET_CONG = 'Chúng con cầu xin, nhờ Đức Kitô, Chúa chúng con. Amen.';
  const THAN_LINH = 'Kính lạy Hoàng thiên Hậu thổ, chư vị Tôn thần, Ngũ Vị Gia Thần.';

  // Bài Công giáo không dùng họ tên, địa chỉ gia chủ: chỉ còn có thể thiếu tên người được giỗ.
  const missingCong = () => missing.filter((m) => m === 'tên người được giỗ');

  if (id === 'cau-nguyen') {
    return {
      title: 'Cầu nguyện tại gia',
      missing: missingCong(),
      paragraphs: [
        DAU_THANH_GIA,
        `Hôm nay, ${ngayDuong}, gia đình chúng con thắp nến trước bàn thờ, cùng dâng lời cầu nguyện.`,
        'Lạy Chúa Giêsu, chúng con cảm tạ Chúa đã gìn giữ gia đình chúng con qua mọi ngày sống. Xin Chúa tha thứ những lỗi lầm chúng con đã phạm.',
        'Xin Chúa chúc lành cho ông bà, cha mẹ, anh chị em và con cháu chúng con, cho cả nhà được bình an, mạnh khỏe, biết yêu thương và nâng đỡ nhau.',
        'Lạy Mẹ Maria, xin cầu bầu cùng Chúa cho gia đình chúng con luôn sống đẹp lòng Chúa.',
        KET_CONG,
      ],
    };
  }

  if (id === 'than-linh') {
    // Trước thần linh xưng "con", như trước Phật.
    return {
      title: 'Khấn thần linh tại gia',
      missing,
      paragraphs: [
        'Kính lạy Hoàng thiên Hậu thổ, chư vị Tôn thần.',
        'Kính lạy Ngũ Vị Gia Thần, ngài Đông trù Tư mệnh Táo phủ Thần quân, ngài Bản gia Thổ địa Long mạch Tôn thần, cùng chư vị Thần linh cai quản trong nhà.',
        `${ngayText}. Tín chủ con là ${hoTen}, ngụ tại ${diaChi}.`,
        `Nhân ngày ${loaiNgay(day)}, con thành tâm sắm sửa hương hoa, trà quả, dâng lên trước án, kính mời chư vị Tôn thần chứng giám.`,
        'Cúi xin chư vị Tôn thần phù hộ cho gia đình con bình an, mạnh khỏe, hòa thuận, làm ăn tấn tới, mọi việc hanh thông.',
        'Con lễ bạc tâm thành, kính cẩn xin được chứng giám.',
      ],
    };
  }

  if (id === 'le-phat') {
    // Trước Phật luôn xưng "con", dù xưng hô với ông bà là "cháu".
    const tinChuPhat = `Tín chủ con là ${hoTen}, ngụ tại ${diaChi}`;
    return {
      title: 'Lễ Phật tại gia',
      missing,
      paragraphs: [
        amen,
        'Con kính lạy mười phương chư Phật, chư Bồ Tát, chư Hiền Thánh Tăng.',
        `${ngayText}. ${tinChuPhat}.`,
        `Nhân ngày ${loaiNgay(day)}, con thành tâm sắm sửa hương hoa, trà quả, dâng lên trước Phật đài.`,
        'Con xin nguyện nương nhờ ơn Tam Bảo, giữ lòng thanh tịnh, làm lành lánh dữ, nhớ ơn cha mẹ, ơn thầy tổ, ơn đất nước và ơn chúng sinh.',
        'Cúi xin chư Phật từ bi gia hộ cho gia đình con bình an, mạnh khỏe, tâm sáng trí mở, được thấy điều lành, làm điều lành.',
        'Con thành tâm đảnh lễ, cúi xin chứng giám.',
        amen,
      ],
    };
  }

  if (id === 'than-tai' || id === 'ong-tao') {
    // Bàn Thần Tài, Ông Táo (Khoa chốt 29/11/2026). Phật giáo mở và kết bằng câu niệm Phật; Khác khấn thần linh, không niệm Phật.
    // Công giáo không có hai bàn này; nếu lỡ gọi thì dùng lối của Khác.
    const dauPhat = dao === 'phat';
    const mo = dauPhat ? [amen, 'Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.'] : ['Kính lạy Hoàng thiên Hậu thổ, chư vị Tôn thần.'];
    const ket = ['Con lễ bạc tâm thành, kính cẩn xin được chứng giám.', ...(dauPhat ? [amen] : [])];
    const tinChuCon = `${ngayText}. Tín chủ con là ${hoTen}, ngụ tại ${diaChi}.`;
    if (id === 'than-tai') {
      const dip =
        day === 10 && month === 1
          ? 'Nhân ngày vía Thần Tài mùng Mười tháng Giêng'
          : day === 2
            ? 'Nhân ngày mùng Hai'
            : day === 16
              ? 'Nhân ngày Mười sáu'
              : day === 1 || day === 15
                ? `Nhân ngày ${loaiNgay(day)}`
                : '';
      return {
        title: 'Thần Tài, Thổ Địa',
        missing,
        paragraphs: [
          ...mo,
          'Con kính lạy ngài Thần Tài vị tiền, ngài Thổ Địa Long Mạch Tôn thần, cùng chư vị Thần linh cai quản trong nhà này.',
          tinChuCon,
          `${dip ? `${dip}, con` : 'Con'} thành tâm sắm sửa hương hoa, trà quả, kim ngân, lễ vật, dâng lên trước án.`,
          'Kính mời ngài Thần Tài, ngài Thổ Địa giáng lâm trước án, chứng giám lòng thành.',
          'Cúi xin chư vị phù hộ cho gia đình con bình an, mạnh khỏe, buôn may bán đắt, làm ăn thuận lợi, tài lộc dồi dào, mọi việc hanh thông.',
          ...ket,
        ],
      };
    }
    // Ông Táo: ngày 23 tháng Chạp là bài tiễn ông Táo về trời
    if (day === 23 && month === 12) {
      return {
        title: 'Tiễn ông Táo về trời',
        missing,
        paragraphs: [
          ...mo,
          'Con kính lạy ngài Đông trù Tư mệnh Táo phủ Thần quân.',
          tinChuCon,
          'Nhân ngày hai mươi ba tháng Chạp, Táo quân về chầu Trời, con thành tâm sắm sửa hương hoa, trà quả, áo mũ, cá chép, lễ vật, dâng lên trước án, kính tiễn ngài lên đường bình an.',
          'Cúi xin ngài tâu với Ngọc Hoàng những điều tốt đẹp của gia đình con trong năm qua, bỏ qua những điều lỗi lầm, phù hộ cho cả nhà năm mới bình an, mạnh khỏe, làm ăn thuận lợi, mọi việc hanh thông.',
          ...ket,
        ],
      };
    }
    const dipTao = day === 1 || day === 15 ? `Nhân ngày ${loaiNgay(day)}, con` : 'Con';
    return {
      title: 'Ông Táo',
      missing,
      paragraphs: [
        ...mo,
        'Con kính lạy ngài Đông trù Tư mệnh Táo phủ Thần quân.',
        tinChuCon,
        `${dipTao} thành tâm sắm sửa hương hoa, trà quả, dâng lên trước án, kính mời ngài chứng giám.`,
        'Cúi xin ngài phù hộ cho gia đình con bình an, mạnh khỏe, bếp lửa ấm êm, cơm no áo ấm, mọi việc hanh thông.',
        ...ket,
      ],
    };
  }

  if (id === 'gia-tien' && dao === 'cong') {
    return {
      title: 'Cầu cho ông bà',
      missing: missingCong(),
      paragraphs: [
        DAU_THANH_GIA,
        `Hôm nay, ${ngayCong}, gia đình chúng con thắp nến, dâng hương tưởng nhớ ông bà tổ tiên nội ngoại.`,
        'Lạy Chúa, chúng con cảm tạ Chúa đã ban cho chúng con ông bà, cha mẹ, những người đã sinh thành, dưỡng dục và để lại cho chúng con đức tin cùng bao điều tốt đẹp.',
        'Xin Chúa thương cho linh hồn ông bà tổ tiên chúng con được nghỉ yên trong Chúa và hưởng ánh sáng muôn đời.',
        'Xin Chúa chúc lành cho con cháu, giúp chúng con sống hiếu thảo, yêu thương nhau như lòng ông bà mong muốn.',
        KET_CONG,
      ],
    };
  }

  if (id === 'gia-tien') {
    const giua = [
      `${X} kính lạy Tổ tiên nội ngoại hai bên, các vị hương linh thân tộc.`,
      `${ngayText}. ${tinChu}.`,
      `Nhân ngày ${loaiNgay(day)}, ${xung} thành tâm sắm sửa hương hoa, trà quả, lễ vật, dâng lên trước án, kính mời Tổ tiên nội ngoại về chứng giám tấm lòng thành.`,
      `Cúi xin Tổ tiên phù hộ độ trì cho con cháu bình an, mạnh khỏe, hòa thuận, làm ăn tấn tới, sống theo điều thiện.`,
      `Chúng ${xung} lễ bạc tâm thành, kính cẩn xin được chứng giám.`,
    ];
    if (dao === 'khong') return { title: 'Gia tiên Mùng 1, Rằm', missing, paragraphs: [THAN_LINH, ...giua] };
    return {
      title: 'Gia tiên Mùng 1, Rằm',
      missing,
      paragraphs: [
        amen,
        `${X} kính lạy Tổ tiên nội ngoại hai bên, các vị hương linh thân tộc.`,
        `${ngayText}. ${tinChu}.`,
        `Nhân ngày ${loaiNgay(day)}, ${xung} thành tâm sắm sửa hương hoa, trà quả, lễ vật, dâng lên trước án, kính mời Tổ tiên nội ngoại về chứng giám tấm lòng thành.`,
        `Cúi xin Tổ tiên phù hộ độ trì cho con cháu bình an, mạnh khỏe, hòa thuận, làm ăn tấn tới, sống theo điều thiện.`,
        `Chúng ${xung} lễ bạc tâm thành, kính cẩn xin được chứng giám.`,
        amen,
      ],
    };
  }

  // giỗ
  const nguoi = need(ctx.nguoiMat ?? '', 'tên người được giỗ');
  const lan = ctx.lanThu ? `giỗ lần thứ ${ctx.lanThu}` : 'ngày giỗ';
  const thongTin = [ctx.namSinh ? `sinh năm ${ctx.namSinh}` : '', ctx.namMat ? `mất năm ${ctx.namMat}` : ''].filter(Boolean).join(', ');
  if (dao === 'cong') {
    return {
      title: 'Ngày giỗ',
      missing: missingCong(),
      paragraphs: [
        DAU_THANH_GIA,
        `Hôm nay, ${ngayCong}, là ${lan} của ${nguoi}${thongTin ? ` (${thongTin})` : ''}.`,
        `Gia đình chúng con quây quần thắp nến, dâng hương, cùng nhau tưởng nhớ và cầu nguyện cho ${nguoi}.`,
        `Lạy Chúa, chúng con cảm tạ Chúa vì những năm tháng ${nguoi} đã sống, đã yêu thương và chăm lo cho gia đình chúng con.`,
        `Xin Chúa thương tha thứ mọi lỗi lầm ${nguoi} đã phạm khi còn sống, cho ${nguoi} được nghỉ yên trong Chúa và hưởng ánh sáng muôn đời.`,
        'Xin Chúa an ủi những người còn sống, giúp con cháu sống hiếu thảo và yêu thương nhau.',
        KET_CONG,
      ],
    };
  }
  if (dao === 'khong') {
    return {
      title: 'Ngày giỗ',
      missing,
      paragraphs: [
        THAN_LINH,
        `${X} kính lạy Tổ tiên nội ngoại, hương linh ${nguoi}.`,
        `${ngayText}, nhằm ${lan} của ${nguoi}${thongTin ? ` (${thongTin})` : ''}.`,
        `${tinChu}, cùng toàn thể gia quyến thành tâm sắm sửa hương hoa, trà quả, cơm canh, lễ vật, dâng lên trước án.`,
        `Kính mời hương linh ${nguoi} cùng chư vị hương linh nội ngoại về đây thụ hưởng lễ vật, chứng giám lòng thành của con cháu.`,
        `Cúi xin hương linh ${nguoi} phù hộ độ trì cho con cháu bình an, mạnh khỏe, hòa thuận, làm ăn tấn tới.`,
        `Chúng ${xung} lễ bạc tâm thành, kính cẩn xin được chứng giám.`,
      ],
    };
  }
  return {
    title: 'Ngày giỗ',
    missing,
    paragraphs: [
      amen,
      // trước Phật luôn xưng "con", dù khấn người đã khuất xưng gì
      'Con kính lạy chín phương Trời, mười phương chư Phật, chư Phật mười phương.',
      `${X} kính lạy Tổ tiên nội ngoại, hương linh ${nguoi}.`,
      `${ngayText}, nhằm ${lan} của ${nguoi}${thongTin ? ` (${thongTin})` : ''}.`,
      `${tinChu}, cùng toàn thể gia quyến thành tâm sắm sửa hương hoa, trà quả, cơm canh, lễ vật, dâng lên trước án.`,
      `Kính mời hương linh ${nguoi} cùng chư vị hương linh nội ngoại về đây thụ hưởng lễ vật, chứng giám lòng thành của con cháu.`,
      `Cúi xin hương linh ${nguoi} siêu sinh miền an lạc, phù hộ độ trì cho con cháu bình an, mạnh khỏe, hòa thuận, làm ăn tấn tới.`,
      `Chúng ${xung} lễ bạc tâm thành, kính cẩn xin được chứng giám.`,
      amen,
    ],
  };
}

/** Bài văn khấn do người dùng tự soạn, lưu trên máy. */
export interface VanKhanRieng {
  id: string;
  title: string;
  body: string;
}

/** Chỗ người dùng có thể chèn để bài tự điền thông tin. */
export const TOKENS = [
  { key: '{ten}', label: 'Họ tên' },
  { key: '{diachi}', label: 'Địa chỉ' },
  { key: '{ngay}', label: 'Ngày âm lịch' },
] as const;

/** Điền các chỗ {ten}, {diachi}, {ngay} vào bài tự soạn. Chữ khác giữ nguyên. */
export function fillRieng(r: VanKhanRieng, ctx: Pick<VanKhanCtx, 'giaChu' | 'lunar'>): VanKhanDoc {
  const missing: string[] = [];
  const val = (v: string, label: string) => {
    const t = v.trim();
    if (t) return t;
    if (!missing.includes(label)) missing.push(label);
    return BLANK;
  };
  const { day, month, year } = ctx.lunar;
  const text = r.body
    .replace(/\{ten\}/gi, () => val(ctx.giaChu.hoTen, 'họ tên của bạn'))
    .replace(/\{diachi\}/gi, () => val(ctx.giaChu.diaChi, 'địa chỉ'))
    .replace(/\{ngay\}/gi, () => `ngày ${day} tháng ${month} năm ${canChiYear(year)} (âm lịch)`);
  const paragraphs = text
    .split(/\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
  return { title: r.title.trim() || 'Bài của tôi', paragraphs, missing };
}
