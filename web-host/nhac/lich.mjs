/** Phần tính toán của máy chủ nhắc (không đụng mạng, ổ đĩa): kiểm tra dữ liệu gửi lên, chia nhắc theo giờ. */
import { createHash } from 'node:crypto';

export const GIOI_HAN = { nhac: 1000, tieuDe: 160, noiDung: 300, khoa: 200, diaChi: 1024, duongDan: 200 };
/** Đường dẫn mở khi bấm thông báo (vd. nhắc tụng kinh → "/phong-tung?id=an-lac"): chỉ đường dẫn trong app, bắt đầu bằng một "/"
 *  (không "//trang-khac", không "\\"), để thông báo không mở ra trang ngoài. Sai thì bỏ, bấm vào mở trang chủ như cũ. */
export const duongDanHopLe = (u) => typeof u === 'string' && u.length <= GIOI_HAN.duongDan && /^\/(?![/\\])[\w\-./?=&%]*$/.test(u);
/** Nhắc đã quá giờ hơn chừng này (máy chủ tắt một lúc) thì bỏ, không nhắc muộn. */
export const TRE_TOI_DA = 2 * 60 * 60 * 1000;
/** Nhắc hẹn xa hơn chừng này thì bỏ qua (app gửi lại lịch mỗi lần mở). */
const XA_NHAT = 400 * 24 * 60 * 60 * 1000;

/** Dịch vụ gửi thông báo của trình duyệt: Chrome/Android (Google), Firefox (Mozilla), Edge (Microsoft), Safari/iPhone (Apple).
 *  Chỉ gửi tới các địa chỉ này, để không ai mượn máy chủ gọi tới địa chỉ khác. */
const MAY_GUI = ['fcm.googleapis.com', 'android.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com', 'push.apple.com'];

/** `choPhepThu`: chỉ để chạy thử trên máy (cho phép https://127.0.0.1). */
export function diaChiHopLe(endpoint, choPhepThu = false) {
  let u;
  try {
    u = new URL(endpoint);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  if (choPhepThu && (u.hostname === '127.0.0.1' || u.hostname === 'localhost')) return true;
  if (u.port) return false;
  return MAY_GUI.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
}

/** Mã của một máy (theo địa chỉ nhận thông báo), không lưu thẳng địa chỉ làm tên. */
export function idCua(endpoint) {
  return createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 32);
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/** Kiểm tra dữ liệu gửi lên POST /api/nhac. Trả về { loi } hoặc { id, sub, nhac } (nhac đã sắp theo giờ). */
export function kiemTraDangKy(body, now, choPhepThu = false) {
  if (!body || typeof body !== 'object') return { loi: 'thiếu dữ liệu' };
  const sub = body.sub;
  if (!sub || typeof sub.endpoint !== 'string' || sub.endpoint.length > GIOI_HAN.diaChi || !diaChiHopLe(sub.endpoint, choPhepThu)) {
    return { loi: 'địa chỉ nhận thông báo không hợp lệ' };
  }
  const k = sub.keys;
  const khoaOk = (v) => typeof v === 'string' && v.length > 0 && v.length <= GIOI_HAN.khoa && B64URL.test(v);
  if (!k || !khoaOk(k.p256dh) || !khoaOk(k.auth)) return { loi: 'khoá không hợp lệ' };
  if (!Array.isArray(body.nhac) || body.nhac.length > GIOI_HAN.nhac) return { loi: 'lịch nhắc không hợp lệ' };
  const nhac = [];
  for (const n of body.nhac) {
    if (!n || typeof n.at !== 'number' || !Number.isFinite(n.at) || typeof n.title !== 'string' || typeof n.body !== 'string') {
      return { loi: 'lịch nhắc không hợp lệ' };
    }
    if (n.at < now - TRE_TOI_DA || n.at > now + XA_NHAT) continue;
    const x = { at: Math.round(n.at), title: n.title.slice(0, GIOI_HAN.tieuDe), body: n.body.slice(0, GIOI_HAN.noiDung) };
    if (duongDanHopLe(n.url)) x.url = n.url;
    nhac.push(x);
  }
  nhac.sort((a, b) => a.at - b.at);
  return { id: idCua(sub.endpoint), sub: { endpoint: sub.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } }, nhac };
}

/** Chia lịch nhắc của một máy lúc `now`: tới giờ thì gửi, quá giờ lâu thì bỏ, chưa tới giờ thì giữ. */
export function chiaTheoGio(nhac, now, tre = TRE_TOI_DA) {
  const gui = [];
  const giu = [];
  let bo = 0;
  for (const n of nhac) {
    if (n.at > now) giu.push(n);
    else if (now - n.at <= tre) gui.push(n);
    else bo += 1;
  }
  return { gui, giu, bo };
}
