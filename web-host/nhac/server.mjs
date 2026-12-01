/**
 * Máy chủ nhắc nhở (web push) cho bản web của Cội Nguồn Việt.
 * App trên điện thoại tự nhắc ngay trên máy; trình duyệt thì không hẹn giờ được khi đã đóng trang, nên bản web gửi lịch
 * nhắc lên đây, tới giờ máy chủ gửi thông báo về máy qua dịch vụ thông báo của trình duyệt (Google, Apple, Mozilla...).
 *
 * Chạy: npm install --omit=dev && NHAC_LIEN_HE=mailto:ban@email.com node server.mjs
 * Biến môi trường: NHAC_PORT (8787), NHAC_HOST (127.0.0.1), NHAC_DATA (./data), NHAC_LIEN_HE (địa chỉ liên hệ, Apple cần),
 * NHAC_KHOA_MAY (khoá chung với máy sửa ảnh, để máy đó báo "ảnh đã làm rõ xong" qua POST /api/nhac/bao; trống = tắt).
 * Đặt sau nginx/Apache: chuyển /api/nhac về http://127.0.0.1:8787 (xem web-host/README.md).
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, promises as fsp } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import webpush from 'web-push';
import { GIOI_HAN, TRE_TOI_DA, chiaTheoGio, duongDanHopLe, idCua, kiemTraDangKy } from './lich.mjs';

const GIAY = 1000;
const PHUT = 60 * GIAY;

/** Đọc JSON gửi lên, tối đa `max` byte. */
function docJson(req, max = 256 * 1024) {
  return new Promise((ok, loi) => {
    let n = 0;
    const parts = [];
    req.on('data', (c) => {
      n += c.length;
      if (n > max) {
        loi(Object.assign(new Error('quá lớn'), { ma: 413 }));
        req.destroy();
      } else parts.push(c);
    });
    req.on('end', () => {
      try {
        ok(JSON.parse(Buffer.concat(parts).toString('utf8') || 'null'));
      } catch {
        loi(Object.assign(new Error('JSON sai'), { ma: 400 }));
      }
    });
    req.on('error', loi);
  });
}

function traLoi(res, ma, obj) {
  res.writeHead(ma, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

/** So khoá không lộ thời gian (băm trước cho bằng độ dài). */
function dungKhoa(guiLen, khoa) {
  const a = createHash('sha256').update(String(guiLen ?? '')).digest();
  const b = createHash('sha256').update(String(khoa)).digest();
  return timingSafeEqual(a, b);
}

/**
 * Tạo máy chủ (chưa mở cổng). `cfg`: data (thư mục dữ liệu), lienHe, gui (hàm gửi, mặc định web-push; để chạy thử),
 * choPhepThu (cho phép địa chỉ https://127.0.0.1), toiDaMay, luotToiDa (số lần gửi lên mỗi 10 phút mỗi IP), nhipMs,
 * khoaMay (khoá của máy sửa ảnh cho POST /api/nhac/bao; trống thì đường này tắt).
 */
export function taoMayChu(cfg = {}) {
  const dir = cfg.data ?? path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
  mkdirSync(dir, { recursive: true });

  // Khoá gửi thông báo (VAPID): tạo một lần rồi giữ nguyên. Đổi khoá thì mọi máy phải đăng ký lại (app tự làm khi mở).
  const fKhoa = path.join(dir, 'vapid.json');
  let khoa;
  if (existsSync(fKhoa)) khoa = JSON.parse(readFileSync(fKhoa, 'utf8'));
  else {
    khoa = webpush.generateVAPIDKeys();
    writeFileSync(fKhoa, JSON.stringify(khoa), { mode: 0o600 });
  }
  const vapid = { subject: cfg.lienHe ?? 'mailto:coi-nguon-viet@example.com', publicKey: khoa.publicKey, privateKey: khoa.privateKey };
  const gui = cfg.gui ?? ((sub, payload, opt) => webpush.sendNotification(sub, payload, opt));
  const choPhepThu = !!cfg.choPhepThu;
  const toiDaMay = cfg.toiDaMay ?? 5000;
  const khoaMay = String(cfg.khoaMay ?? '').trim();
  const luotToiDa = cfg.luotToiDa ?? 120;

  // Lịch nhắc của từng máy: { [id]: { sub, nhac: [{ at, title, body, lan? }], capNhat } }
  const fLich = path.join(dir, 'nhac.json');
  const may = existsSync(fLich) ? JSON.parse(readFileSync(fLich, 'utf8')) : {};
  let henGhi = null;
  let canGhi = false;
  let dangGhi = Promise.resolve();
  const ghi = async () => {
    const tmp = `${fLich}.tmp`;
    await fsp.writeFile(tmp, JSON.stringify(may), { mode: 0o600 });
    await fsp.rename(tmp, fLich);
  };
  /** Ghi xuống ổ đĩa sau một chút (gộp nhiều thay đổi liền nhau), lần lượt từng lần. */
  const luu = () => {
    canGhi = true;
    if (henGhi) return;
    henGhi = setTimeout(() => {
      henGhi = null;
      dangGhi = dangGhi
        .then(() => {
          if (!canGhi) return undefined;
          canGhi = false;
          return ghi();
        })
        .catch((e) => console.error('Ghi lịch nhắc lỗi:', e.message));
    }, 300);
  };

  // Giới hạn số lần gửi lên của mỗi IP (sau nginx/Apache: lấy IP thật từ X-Real-IP / X-Forwarded-For)
  const luot = new Map();
  const ipCua = (req) => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const quaNhieu = (ip) => {
    const now = Date.now();
    const r = luot.get(ip);
    if (!r || now - r.tu > 10 * PHUT) {
      luot.set(ip, { n: 1, tu: now });
      return false;
    }
    r.n += 1;
    return r.n > luotToiDa;
  };
  const donLuot = setInterval(() => {
    const now = Date.now();
    for (const [ip, r] of luot) if (now - r.tu > 10 * PHUT) luot.delete(ip);
  }, 10 * PHUT);
  donLuot.unref();

  const server = http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://x');
    try {
      if (req.method === 'GET' && pathname === '/api/nhac/khoa') return traLoi(res, 200, { key: vapid.publicKey });
      if (req.method === 'GET' && pathname === '/api/nhac/song') return traLoi(res, 200, { ok: true });
      if (req.method === 'POST' && pathname === '/api/nhac/bao') {
        // Máy sửa ảnh báo "ảnh đã làm rõ xong" cho đúng máy đã gửi ảnh (địa chỉ nhận thông báo app gửi kèm việc).
        // Chỉ máy có khoá mới gọi được; chỉ gửi tới máy đã đăng ký nhận thông báo ở đây (POST /api/nhac).
        if (!khoaMay) return traLoi(res, 404, { loi: 'không có' });
        const auth = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
        if (!dungKhoa(auth, khoaMay)) return traLoi(res, 401, { loi: 'sai khoá' });
        const body = await docJson(req, 8 * 1024);
        if (!body || typeof body.endpoint !== 'string' || typeof body.title !== 'string' || typeof body.body !== 'string') {
          return traLoi(res, 400, { loi: 'thiếu dữ liệu' });
        }
        const id = idCua(body.endpoint);
        const m = may[id];
        if (!m) return traLoi(res, 404, { loi: 'máy này chưa đăng ký nhận thông báo' });
        const payload = { title: body.title.slice(0, GIOI_HAN.tieuDe), body: body.body.slice(0, GIOI_HAN.noiDung), url: duongDanHopLe(body.url) ? body.url : '/' };
        try {
          await gui(m.sub, JSON.stringify(payload), { TTL: 24 * 60 * 60, urgency: 'normal', vapidDetails: vapid, timeout: 15 * GIAY });
          return traLoi(res, 200, { ok: true });
        } catch (e) {
          const ma = e?.statusCode;
          if (ma === 404 || ma === 410) {
            delete may[id]; // máy này đã thôi nhận thông báo
            luu();
            return traLoi(res, 410, { loi: 'máy đã thôi nhận thông báo' });
          }
          console.error('Báo ảnh xong lỗi:', ma ?? e?.message);
          return traLoi(res, 502, { loi: 'chưa gửi được, thử lại sau' });
        }
      }
      if (req.method === 'POST' && (pathname === '/api/nhac' || pathname === '/api/nhac/huy')) {
        if (quaNhieu(ipCua(req))) return traLoi(res, 429, { loi: 'gửi quá nhiều, thử lại sau' });
        if (!String(req.headers['content-type'] ?? '').includes('application/json')) return traLoi(res, 415, { loi: 'cần JSON' });
        const body = await docJson(req);
        if (pathname === '/api/nhac/huy') {
          // xóa tài khoản trong app / thôi nhận: xóa hẳn lịch nhắc của máy này
          if (!body || typeof body.endpoint !== 'string') return traLoi(res, 400, { loi: 'thiếu địa chỉ' });
          delete may[idCua(body.endpoint)];
          luu();
          return traLoi(res, 200, { ok: true });
        }
        const r = kiemTraDangKy(body, Date.now(), choPhepThu);
        if (r.loi) return traLoi(res, 400, { loi: r.loi });
        if (!may[r.id] && Object.keys(may).length >= toiDaMay) return traLoi(res, 503, { loi: 'máy chủ đầy' });
        may[r.id] = { sub: r.sub, nhac: r.nhac, capNhat: Date.now() };
        luu();
        return traLoi(res, 200, { ok: true, n: r.nhac.length });
      }
      return traLoi(res, 404, { loi: 'không có' });
    } catch (e) {
      return traLoi(res, e.ma === 413 ? 413 : 400, { loi: e.ma === 413 ? 'dữ liệu quá lớn' : 'dữ liệu sai' });
    }
  });

  /** Gửi các nhắc tới giờ. Máy đã thôi nhận (404/410) thì xóa; lỗi tạm thì thử lại ở nhịp sau, tối đa 5 lần. */
  let dangGuiNhac = false;
  async function guiDenHan(now = Date.now()) {
    if (dangGuiNhac) return 0;
    dangGuiNhac = true;
    let n = 0;
    try {
      for (const [id, m] of Object.entries(may)) {
        const { gui: toiGio, giu, bo } = chiaTheoGio(m.nhac, now);
        if (!toiGio.length && !bo) continue;
        m.nhac = giu;
        luu();
        for (const x of toiGio) {
          try {
            // url: bấm vào thông báo thì mở màn này (vd. nhắc tụng kinh → Phật đường của chùa); không có thì trang chủ
            await gui(m.sub, JSON.stringify({ title: x.title, body: x.body, url: x.url ?? '/' }), {
              TTL: 3 * 60 * 60,
              urgency: 'normal',
              vapidDetails: vapid,
              timeout: 15 * GIAY,
            });
            n += 1;
          } catch (e) {
            const ma = e?.statusCode;
            if (ma === 404 || ma === 410) {
              delete may[id]; // máy này đã thôi nhận thông báo (gỡ app, tắt quyền)
              luu();
              break;
            }
            const lan = (x.lan ?? 0) + 1;
            if (lan < 5 && now - x.at < TRE_TOI_DA) m.nhac.push({ ...x, lan });
            console.error('Gửi nhắc lỗi:', ma ?? e?.message); // không ghi nội dung nhắc (có tên người)
          }
        }
        m.nhac.sort((a, b) => a.at - b.at);
      }
    } finally {
      dangGuiNhac = false;
    }
    return n;
  }
  const nhip = setInterval(() => void guiDenHan(), cfg.nhipMs ?? 15 * GIAY);

  return {
    server,
    guiDenHan,
    khoaCongKhai: vapid.publicKey,
    soMay: () => Object.keys(may).length,
    lichCua: (endpoint) => may[idCua(endpoint)]?.nhac ?? null,
    /** Tắt: thôi gửi, ghi dữ liệu xuống ổ đĩa, đóng cổng. */
    async dong() {
      clearInterval(nhip);
      clearInterval(donLuot);
      if (henGhi) clearTimeout(henGhi);
      await dangGhi;
      writeFileSync(`${fLich}.tmp`, JSON.stringify(may), { mode: 0o600 });
      renameSync(`${fLich}.tmp`, fLich);
      await new Promise((ok) => server.close(() => ok()));
    },
  };
}

// Chạy trực tiếp: node server.mjs
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.NHAC_PORT || 8787);
  const host = process.env.NHAC_HOST || '127.0.0.1';
  if (!process.env.NHAC_LIEN_HE) {
    console.warn('Chưa đặt NHAC_LIEN_HE (vd. mailto:ban@email.com). Apple cần địa chỉ liên hệ thật mới gửi thông báo tới iPhone.');
  }
  const mc = taoMayChu({ data: process.env.NHAC_DATA, lienHe: process.env.NHAC_LIEN_HE, khoaMay: process.env.NHAC_KHOA_MAY });
  mc.server.listen(port, host, () => console.log(`Máy chủ nhắc Cội Nguồn Việt đang chạy: http://${host}:${port}/api/nhac`));
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
      mc.dong().finally(() => process.exit(0));
    });
  }
}
