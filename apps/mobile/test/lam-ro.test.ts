import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SO_LUOT_MIEN_PHI, cauCho, cauLoiViec, duongGoc, guiDuoc, laAi, loiLamRo, maViec, maySong, type TinhHinh } from '../src/lib/lamRo/thuan';
import { anhThanhChuoi, layNhap, luuNhap, nhapHopLe, NHAP_HET_HAN } from '../src/lib/nhapAnh';
import { cachTuCaiDat, chuanMa, emailHopLe, hoSoLenMay, loiDangNhap, maHopLe, MOI_CACH, moTaNguoi, thamSoTuUrl } from '../src/lib/taiKhoan/thuan';

describe('tài khoản: địa chỉ trả về sau đăng nhập', () => {
  it('đọc mã PKCE trong ?code=', () => {
    expect(thamSoTuUrl('coinguon://dang-nhap?code=abc-123')).toEqual({ code: 'abc-123' });
    expect(thamSoTuUrl('https://x.vn/dang-nhap?code=a%2Bb&state=1')).toEqual({ code: 'a+b', state: '1' });
  });
  it('đọc token trong phần #', () => {
    const p = thamSoTuUrl('exp://192.168.1.2:8081/--/dang-nhap#access_token=AT&refresh_token=RT&expires_in=3600');
    expect(p.access_token).toBe('AT');
    expect(p.refresh_token).toBe('RT');
  });
  it('cả ? lẫn #, và lỗi người dùng huỷ', () => {
    expect(thamSoTuUrl('/dang-nhap?error=access_denied#error_description=Nguoi+dung+huy')).toEqual({
      error: 'access_denied',
      error_description: 'Nguoi dung huy',
    });
    expect(thamSoTuUrl('/dang-nhap')).toEqual({});
  });
});

describe('tài khoản: email, mã 6 số, câu báo lỗi', () => {
  it('email', () => {
    expect(emailHopLe('ten@gmail.com')).toBe(true);
    expect(emailHopLe('  ten@gmail.com ')).toBe(true);
    expect(emailHopLe('ten@gmail')).toBe(false);
    expect(emailHopLe('ten gmail.com')).toBe(false);
  });
  it('mã: bỏ khoảng trắng, 6–10 số', () => {
    expect(chuanMa(' 123 456 ')).toBe('123456');
    expect(maHopLe('123 456')).toBe(true);
    expect(maHopLe('12345')).toBe(false);
    expect(maHopLe('12a456')).toBe(false);
  });
  it('lỗi thường gặp ra câu dễ hiểu', () => {
    expect(loiDangNhap({ code: 'over_email_send_rate_limit', status: 429 })).toMatch(/quá nhiều/);
    expect(loiDangNhap({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toMatch(/Mã không đúng/);
    expect(loiDangNhap({ message: 'Unsupported provider: provider is not enabled' })).toMatch(/chưa được bật/);
    expect(loiDangNhap(new TypeError('Failed to fetch'))).toMatch(/kết nối/);
    expect(loiDangNhap(null)).toMatch(/Chưa đăng nhập được/);
  });
  it('mô tả người đang đăng nhập', () => {
    expect(moTaNguoi({ email: 'a@gmail.com', app_metadata: { provider: 'google' } })).toBe('a@gmail.com (Google)');
    expect(moTaNguoi({ email: 'x@privaterelay.appleid.com', app_metadata: { provider: 'apple' } })).toBe('Apple (ẩn email)');
    expect(moTaNguoi({ email: 'a@b.vn', app_metadata: { provider: 'email' } })).toBe('a@b.vn');
    expect(moTaNguoi(null)).toBe('');
  });
});

describe('tài khoản: chỉ hiện cách đăng nhập đã bật trên Supabase', () => {
  it('đọc GET /auth/v1/settings', () => {
    expect(cachTuCaiDat({ external: { apple: false, google: true, email: true, phone: false }, disable_signup: false })).toEqual({
      apple: false,
      google: true,
      email: true,
    });
  });
  it('thiếu mục nào thì coi như bật mục đó', () => {
    expect(cachTuCaiDat({ external: { google: false } })).toEqual({ apple: true, google: false, email: true });
  });
  it('dạng lạ thì hiện đủ', () => {
    expect(cachTuCaiDat(null)).toEqual(MOI_CACH);
    expect(cachTuCaiDat({ message: 'No API key found in request' })).toEqual(MOI_CACH);
    expect(cachTuCaiDat({ external: 'x' })).toEqual(MOI_CACH);
    expect(cachTuCaiDat({ external: { apple: 'yes' } }).apple).toBe(true);
  });
});

describe('tài khoản: hồ sơ đưa lên máy chủ lấy từ những gì đã nhập', () => {
  it('đủ các cột, chuỗi theo ràng buộc 1–30 ký tự', () => {
    const h = hoSoLenMay({
      profile: { ten: '  Minh  ', xungHo: 'chu', gioiTinh: 'nam', nhomTuoi: '45-54', phapDanh: 'Tâm An', tenThanh: '' },
      tonGiao: 'phat',
      daChonDao: true,
    });
    expect(h).toEqual({
      display_name: 'Minh',
      gioi_tinh: 'nam',
      nhom_tuoi: '45-54',
      xung_ho: 'chu',
      phap_danh: 'Tâm An',
      ten_thanh: null,
      ton_giao: 'phat',
      da_chon_dao: true,
    });
  });
  it('dữ liệu cũ chỉ có xưng hô: suy ra giới tính; tên quá dài thì không gửi', () => {
    const h = hoSoLenMay({ profile: { ten: 'x'.repeat(31), xungHo: 'ba' }, tonGiao: 'khong' });
    expect(h.gioi_tinh).toBe('nu');
    expect(h.display_name).toBeNull();
    expect(h.nhom_tuoi).toBeNull();
    expect(h.da_chon_dao).toBe(false);
  });
});

describe('làm rõ ảnh: mã việc, đường dẫn', () => {
  it('mã việc đúng dạng UUID v4, khác nhau', () => {
    const a = maViec();
    const b = maViec();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a).not.toBe(b);
    expect(maViec(() => new Uint8Array(16))).toBe('00000000-0000-4000-8000-000000000000');
  });
  it('ảnh gốc nằm trong thư mục của người dùng', () => {
    expect(duongGoc('u1', 'v1')).toBe('u1/v1/goc.jpg');
  });
});

describe('làm rõ ảnh: câu hiện lúc chờ', () => {
  it('đang làm: theo loại', () => {
    expect(cauCho({ trang_thai: 'dang_sua', vi_tri: 0, may_song: true, loai: 'lam_sang' }, true).tieuDe).toBe('Đang làm sáng ảnh…');
    expect(cauCho({ trang_thai: 'dang_sua', vi_tri: 0, may_song: true, loai: 'sua_ai' }, true).tieuDe).toBe('Đang sửa ảnh bằng AI…');
    expect(cauCho({ trang_thai: 'dang_sua', vi_tri: 0, may_song: true, loai: 'sua_ai' }, true).chiTiet).toMatch(/^Thường mất vài phút\./); // AI chạy trên card
    expect(cauCho({ trang_thai: 'dang_sua', vi_tri: 0, may_song: true }, true).tieuDe).toBe('Đang làm sáng ảnh…'); // máy chủ cũ
  });
  it('sửa AI đang tạm nghỉ', () => {
    const c = cauCho({ trang_thai: 'cho', vi_tri: 1, may_song: false, loai: 'sua_ai' }, true);
    expect(c.tieuDe).toBe('Sửa ảnh AI đang tạm nghỉ');
    expect(c.chiTiet).toMatch(/tự sửa/);
  });
  it('xếp hàng, máy chạy', () => {
    expect(cauCho({ trang_thai: 'cho', vi_tri: 1, may_song: true }, true).tieuDe).toMatch(/Sắp tới lượt/);
    expect(cauCho({ trang_thai: 'cho', vi_tri: 4, may_song: true }, true).tieuDe).toBe('Đang xếp hàng: thứ 4');
  });
  it('máy nghỉ: ảnh đã lưu thì dặn mở bàn thờ là thấy', () => {
    const c = cauCho({ trang_thai: 'cho', vi_tri: 2, may_song: false }, true);
    expect(c.tieuDe).toBe('Máy sửa ảnh đang nghỉ');
    expect(c.chiTiet).toMatch(/bàn thờ/);
  });
  it('ảnh chưa lưu: dặn chờ tại màn này', () => {
    expect(cauCho({ trang_thai: 'cho', vi_tri: 2, may_song: true }, false).chiTiet).toMatch(/chờ ở đây/);
  });
});

describe('làm rõ ảnh: gửi được không', () => {
  const th = (x: Partial<TinhHinh>): TinhHinh => ({
    tong: 10,
    da_dung: 0,
    dang_cho: 0,
    dang_cho_tat_ca: 0,
    con_lai: 10,
    may_song: true,
    ai_song: true,
    ...x,
  });
  it('mỗi hồ sơ 10 lượt sửa AI', () => {
    expect(SO_LUOT_MIEN_PHI).toBe(10);
  });
  it('còn lượt, máy chạy: cả hai loại', () => {
    expect(guiDuoc(th({}), false, 'lam_sang')).toEqual({ duoc: true });
    expect(guiDuoc(th({}), false, 'sua_ai')).toEqual({ duoc: true });
  });
  it('hết lượt sửa AI: vẫn làm sáng được', () => {
    const het = th({ con_lai: 0, da_dung: 10 });
    expect(guiDuoc(het, true, 'sua_ai')).toEqual({ duoc: false, vi: 'Bạn đã dùng hết 10 lượt sửa ảnh AI miễn phí.' });
    // số lượt lấy từ máy chủ (quản trị viên đổi được), không lấy số cố định trong app
    expect(guiDuoc(th({ tong: 3, con_lai: 0, da_dung: 3 }), true, 'sua_ai').vi).toBe('Bạn đã dùng hết 3 lượt sửa ảnh AI miễn phí.');
    expect(guiDuoc(het, true, 'lam_sang')).toEqual({ duoc: true });
  });
  it('lượt cuối đang giữ cho ảnh đang chờ sửa', () => {
    expect(guiDuoc(th({ con_lai: 0, da_dung: 9, dang_cho: 1, dang_cho_tat_ca: 1 }), true, 'sua_ai').vi).toMatch(/đang chờ sửa/);
  });
  it('đang có 3 ảnh chờ (tính cả làm sáng): loại nào cũng phải chờ', () => {
    const day = th({ dang_cho: 0, dang_cho_tat_ca: 3 });
    expect(guiDuoc(day, true, 'lam_sang').duoc).toBe(false);
    expect(guiDuoc(day, true, 'sua_ai').duoc).toBe(false);
    expect(guiDuoc({ tong: 3, da_dung: 0, dang_cho: 3, con_lai: 3, may_song: true }, true, 'lam_sang').duoc).toBe(false); // máy chủ cũ
  });
  it('máy nghỉ: ảnh đã lưu vẫn gửi được, ảnh chưa lưu thì bảo lưu trước', () => {
    expect(guiDuoc(th({ may_song: false }), true, 'lam_sang')).toEqual({ duoc: true });
    expect(guiDuoc(th({ may_song: false }), false, 'lam_sang').vi).toMatch(/lưu ảnh này trước/);
  });
  it('sửa AI tạm nghỉ (chưa cài mô hình / card đang bận): làm sáng vẫn chạy', () => {
    const nghi = th({ ai_song: false });
    expect(maySong(nghi, 'sua_ai')).toBe(false);
    expect(maySong(nghi, 'lam_sang')).toBe(true);
    expect(guiDuoc(nghi, false, 'sua_ai').vi).toMatch(/Sửa ảnh AI đang tạm nghỉ/);
    expect(guiDuoc(nghi, true, 'sua_ai')).toEqual({ duoc: true }); // ảnh đã lưu: nằm chờ
    expect(guiDuoc(nghi, false, 'lam_sang')).toEqual({ duoc: true });
  });
  it('máy chủ bản cũ (không có ai_song): theo may_song', () => {
    expect(maySong({ tong: 3, da_dung: 0, dang_cho: 0, con_lai: 3, may_song: false }, 'sua_ai')).toBe(false);
  });
  it('laAi', () => {
    expect(laAi({ loai: 'sua_ai' })).toBe(true);
    expect(laAi({ loai: 'lam_sang' })).toBe(false);
    expect(laAi({})).toBe(false);
    expect(laAi(null)).toBe(false);
  });
});

describe('làm rõ ảnh: câu báo lỗi', () => {
  it('lỗi từ hàm trên máy chủ', () => {
    expect(loiLamRo({ message: 'het_luot', code: 'P0001' })).toMatch(/hết 10 lượt sửa ảnh AI.*Làm sáng ảnh vẫn dùng được/);
    expect(loiLamRo({ message: 'cho_nhieu' })).toMatch(/3 ảnh chờ/);
    expect(loiLamRo({ message: 'can_ho_so' })).toMatch(/tạo hồ sơ/);
    expect(loiLamRo({ message: 'chua_co_anh' })).toMatch(/chưa gửi lên/);
  });
  it('lỗi kho ảnh, mạng, phiên', () => {
    expect(loiLamRo({ message: 'Payload too large', statusCode: '413' })).toMatch(/quá lớn/);
    expect(loiLamRo(new TypeError('Network request failed'))).toMatch(/kết nối/);
    expect(loiLamRo({ message: 'JWT expired' })).toMatch(/đăng nhập lại/);
    expect(loiLamRo(undefined)).toMatch(/Chưa làm rõ được/);
  });
  it('lỗi do máy sửa ảnh ghi thì hiện luôn', () => {
    expect(cauLoiViec('Máy sửa ảnh không xử lý được ảnh này')).toBe('Máy sửa ảnh không xử lý được ảnh này');
    expect(cauLoiViec(null)).toMatch(/Bạn thử ảnh khác/);
  });
});

describe('nháp hộp ảnh thờ (bản web quay về sau đăng nhập)', () => {
  const bo = new Map<string, string>();
  const ls = {
    getItem: (k: string) => bo.get(k) ?? null,
    setItem: (k: string, v: string) => void bo.set(k, v),
    removeItem: (k: string) => void bo.delete(k),
  };
  beforeEach(() => {
    bo.clear();
    (globalThis as { localStorage?: unknown }).localStorage = ls;
  });
  afterEach(() => {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
  const n = { ten: 'Ông nội', huy: 'Nguyễn Văn An', sinh: '1938', d: '12', m: '3', mat: '2001', gioChon: null, anh: 'data:image/jpeg;base64,AAA', lamRo: true };

  it('cất rồi đọc lại đúng một lần', () => {
    expect(luuNhap(n, 1000)).toBe(true);
    expect(layNhap(2000)).toEqual({ ...n, anhId: undefined, luc: 1000 });
    expect(layNhap(2000)).toBeNull();
  });
  it('quá 30 phút thì bỏ', () => {
    luuNhap(n, 1000);
    expect(layNhap(1000 + NHAP_HET_HAN + 1)).toBeNull();
  });
  it('chỉ nhận ảnh dạng data URL (blob: mất khi tải lại trang)', () => {
    expect(nhapHopLe({ ...n, anh: 'blob:https://x/1', luc: 5 }, 10)?.anh).toBeNull();
    expect(nhapHopLe({ ...n, ten: 3, luc: 5 }, 10)).toBeNull();
    expect(nhapHopLe('hỏng', 10)).toBeNull();
  });
  it('ảnh đã là data URL thì giữ nguyên', async () => {
    expect(await anhThanhChuoi('data:image/png;base64,AA')).toBe('data:image/png;base64,AA');
  });
});
