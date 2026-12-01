import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import ece from 'http_ece';
import webpush from 'web-push';
import { taoMayChu } from '../server.mjs';

/** Một máy nhận thông báo giả (địa chỉ dạng của Google), có khoá thật để giải mã thử. */
function mayGia(i = 1) {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  return {
    ecdh,
    auth,
    sub: { endpoint: `https://fcm.googleapis.com/fcm/send/thu-${i}`, keys: { p256dh: ecdh.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } },
  };
}
const tmp = () => mkdtempSync(path.join(tmpdir(), 'nhac-'));
async function moCong(mc) {
  await new Promise((ok) => mc.server.listen(0, '127.0.0.1', ok));
  return `http://127.0.0.1:${mc.server.address().port}`;
}
const post = (url, body, headers = {}) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('nhận lịch, gửi đúng giờ một lần, bỏ nhắc quá trễ, giữ nhắc chưa tới', async () => {
  const dir = tmp();
  const da = [];
  const mc = taoMayChu({ data: dir, nhipMs: 1e9, gui: async (sub, payload, opt) => void da.push({ sub, payload: JSON.parse(payload), opt }) });
  const base = await moCong(mc);
  try {
    const key = (await (await fetch(`${base}/api/nhac/khoa`)).json()).key;
    assert.match(key, /^[A-Za-z0-9_-]{80,}$/);
    const now = Date.now();
    const { sub } = mayGia();
    const r = await post(`${base}/api/nhac`, {
      sub,
      nhac: [
        { at: now + 3_600_000, title: 'Mai là Rằm', body: '15/11' },
        { at: now - 60_000, title: 'Hôm nay giỗ ông nội', body: '12/3 âm lịch' },
        { at: now - 30_000, title: 'Chùa An Lạc sắp tụng kinh', body: '20:00 · vào Phật đường', url: '/phong-tung?id=an-lac' },
        { at: now - 3 * 3_600_000, title: 'quá trễ', body: '' },
      ],
    });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).n, 3);
    assert.equal(await mc.guiDenHan(now), 2);
    assert.equal(da.length, 2);
    assert.deepEqual(da[0].payload, { title: 'Hôm nay giỗ ông nội', body: '12/3 âm lịch', url: '/' });
    // nhắc tụng kinh: bấm vào mở thẳng Phật đường của chùa
    assert.deepEqual(da[1].payload, { title: 'Chùa An Lạc sắp tụng kinh', body: '20:00 · vào Phật đường', url: '/phong-tung?id=an-lac' });
    assert.equal(da[0].sub.endpoint, sub.endpoint);
    assert.equal(da[0].opt.vapidDetails.publicKey, key);
    assert.equal(da[0].opt.TTL, 3 * 3600);
    assert.deepEqual(mc.lichCua(sub.endpoint).map((x) => x.title), ['Mai là Rằm']);
    assert.equal(await mc.guiDenHan(now), 0); // không gửi lại lần nữa
    // gửi lịch mới thì thay hẳn lịch cũ (như app đặt lại nhắc)
    await post(`${base}/api/nhac`, { sub, nhac: [] });
    assert.deepEqual(mc.lichCua(sub.endpoint), []);
  } finally {
    await mc.dong();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('máy đã thôi nhận (410) thì xoá; lỗi tạm thì thử lại ở nhịp sau', async () => {
  const dir = tmp();
  let lan = 0;
  const mc = taoMayChu({
    data: dir,
    nhipMs: 1e9,
    gui: async (sub) => {
      lan += 1;
      if (sub.endpoint.endsWith('-1')) throw Object.assign(new Error('gone'), { statusCode: 410 });
      if (lan <= 2) throw Object.assign(new Error('tạm lỗi'), { statusCode: 503 });
    },
  });
  const base = await moCong(mc);
  try {
    const now = Date.now();
    const a = mayGia(1);
    const b = mayGia(2);
    await post(`${base}/api/nhac`, { sub: a.sub, nhac: [{ at: now - 1000, title: 'x', body: '' }] });
    await post(`${base}/api/nhac`, { sub: b.sub, nhac: [{ at: now - 1000, title: 'y', body: '' }] });
    assert.equal(mc.soMay(), 2);
    await mc.guiDenHan(now); // a: 410 -> xoá; b: 503 -> giữ lại thử sau
    assert.equal(mc.lichCua(a.sub.endpoint), null);
    assert.equal(mc.lichCua(b.sub.endpoint).length, 1);
    assert.equal(await mc.guiDenHan(now + 15_000), 1); // lần thử lại thành công
    assert.equal(mc.lichCua(b.sub.endpoint).length, 0);
  } finally {
    await mc.dong();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('từ chối địa chỉ lạ, sai dạng, quá lớn, gửi quá nhiều', async () => {
  const dir = tmp();
  const mc = taoMayChu({ data: dir, nhipMs: 1e9, luotToiDa: 5, gui: async () => {} });
  const base = await moCong(mc);
  try {
    const { sub } = mayGia();
    assert.equal((await post(`${base}/api/nhac`, { sub: { ...sub, endpoint: 'http://169.254.169.254/latest' }, nhac: [] })).status, 400);
    assert.equal((await post(`${base}/api/nhac`, 'không phải json')).status, 400);
    assert.equal((await fetch(`${base}/api/nhac`, { method: 'POST', body: '{}' })).status, 415);
    assert.equal((await post(`${base}/api/nhac`, { sub, nhac: [], pad: 'x'.repeat(300 * 1024) }, { 'X-Real-IP': '10.0.0.9' }).catch(() => ({ status: 413 }))).status, 413);
    for (let i = 0; i < 5; i++) await post(`${base}/api/nhac`, { sub, nhac: [] }, { 'X-Real-IP': '10.0.0.7' });
    assert.equal((await post(`${base}/api/nhac`, { sub, nhac: [] }, { 'X-Real-IP': '10.0.0.7' })).status, 429);
    assert.equal((await post(`${base}/api/nhac`, { sub, nhac: [] }, { 'X-Real-IP': '10.0.0.8' })).status, 200); // IP khác vẫn được
    assert.equal((await fetch(`${base}/khac`)).status, 404);
  } finally {
    await mc.dong();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('xoá tài khoản thì xoá lịch; khởi động lại vẫn giữ lịch và khoá cũ', async () => {
  const dir = tmp();
  const now = Date.now();
  const a = mayGia(1);
  const b = mayGia(2);
  let mc = taoMayChu({ data: dir, nhipMs: 1e9, gui: async () => {} });
  let base = await moCong(mc);
  const key1 = mc.khoaCongKhai;
  await post(`${base}/api/nhac`, { sub: a.sub, nhac: [{ at: now + 60_000, title: 'giữ', body: '' }] });
  await post(`${base}/api/nhac`, { sub: b.sub, nhac: [{ at: now + 60_000, title: 'xoá', body: '' }] });
  assert.equal((await post(`${base}/api/nhac/huy`, { endpoint: b.sub.endpoint })).status, 200);
  await mc.dong();
  mc = taoMayChu({ data: dir, nhipMs: 1e9, gui: async () => {} });
  base = await moCong(mc);
  try {
    assert.equal(mc.khoaCongKhai, key1);
    assert.deepEqual(mc.lichCua(a.sub.endpoint).map((x) => x.title), ['giữ']);
    assert.equal(mc.lichCua(b.sub.endpoint), null);
  } finally {
    await mc.dong();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('mã hoá thật: thông báo gửi đi, máy nhận giải mã ra đúng nội dung', () => {
  const { ecdh, auth, sub } = mayGia();
  const khoa = webpush.generateVAPIDKeys();
  const payload = JSON.stringify({ title: 'Hôm nay giỗ bà ngoại', body: '8/7 âm lịch', url: '/' });
  const d = webpush.generateRequestDetails(sub, payload, {
    TTL: 3 * 3600,
    vapidDetails: { subject: 'mailto:thu@example.com', publicKey: khoa.publicKey, privateKey: khoa.privateKey },
  });
  assert.equal(d.method, 'POST');
  assert.equal(d.endpoint, sub.endpoint);
  assert.equal(d.headers['Content-Encoding'], 'aes128gcm');
  assert.match(d.headers.Authorization, /^vapid t=.+, k=/);
  const ra = ece.decrypt(d.body, { version: 'aes128gcm', privateKey: ecdh, authSecret: auth });
  assert.equal(ra.toString('utf8'), payload);
});

test('máy sửa ảnh báo "ảnh đã làm rõ xong": đúng khoá, đúng máy đã đăng ký', async () => {
  const dir = tmp();
  const da = [];
  const mc = taoMayChu({ data: dir, nhipMs: 1e9, khoaMay: 'khoa-may-sua-anh', gui: async (sub, payload, opt) => void da.push({ sub, payload: JSON.parse(payload), opt }) });
  const base = await moCong(mc);
  try {
    const { sub } = mayGia(7);
    await post(`${base}/api/nhac`, { sub, nhac: [] }); // máy này đã bật thông báo (app gửi lịch)
    const bao = { endpoint: sub.endpoint, title: 'Ảnh thờ đã làm rõ xong', body: 'Mở app để xem.', url: '/ban-tho?lamRo=a1' };
    assert.equal((await post(`${base}/api/nhac/bao`, bao)).status, 401);
    assert.equal((await post(`${base}/api/nhac/bao`, bao, { Authorization: 'Bearer sai' })).status, 401);
    const r = await post(`${base}/api/nhac/bao`, bao, { Authorization: 'Bearer khoa-may-sua-anh' });
    assert.equal(r.status, 200);
    assert.equal(da.length, 1);
    assert.deepEqual(da[0].payload, { title: 'Ảnh thờ đã làm rõ xong', body: 'Mở app để xem.', url: '/ban-tho?lamRo=a1' });
    assert.equal(da[0].sub.endpoint, sub.endpoint);
    // đường dẫn ra ngoài app thì mở trang chủ
    await post(`${base}/api/nhac/bao`, { ...bao, url: 'https://lua-dao.vn' }, { Authorization: 'Bearer khoa-may-sua-anh' });
    assert.equal(da[1].payload.url, '/');
    // máy chưa đăng ký nhận thông báo
    const la = await post(`${base}/api/nhac/bao`, { ...bao, endpoint: 'https://fcm.googleapis.com/fcm/send/la' }, { Authorization: 'Bearer khoa-may-sua-anh' });
    assert.equal(la.status, 404);
    assert.equal((await post(`${base}/api/nhac/bao`, { endpoint: sub.endpoint }, { Authorization: 'Bearer khoa-may-sua-anh' })).status, 400);
  } finally {
    await mc.dong();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('không đặt khoá máy sửa ảnh thì đường báo tắt', async () => {
  const dir = tmp();
  const mc = taoMayChu({ data: dir, nhipMs: 1e9, gui: async () => {} });
  const base = await moCong(mc);
  try {
    const r = await post(`${base}/api/nhac/bao`, { endpoint: 'https://fcm.googleapis.com/x', title: 't', body: 'b' }, { Authorization: 'Bearer ' });
    assert.equal(r.status, 404);
  } finally {
    await mc.dong();
    rmSync(dir, { recursive: true, force: true });
  }
});
