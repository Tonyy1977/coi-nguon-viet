import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRE_TOI_DA, chiaTheoGio, diaChiHopLe, duongDanHopLe, idCua, kiemTraDangKy } from '../lich.mjs';

const SUB = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'BKx_abc-123', auth: 'q1w2e3' } };

test('chỉ nhận địa chỉ của dịch vụ thông báo trình duyệt', () => {
  for (const ok of [
    'https://fcm.googleapis.com/fcm/send/x',
    'https://web.push.apple.com/QK7x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://wns2-by3p.notify.windows.com/w/?token=x',
  ]) assert.equal(diaChiHopLe(ok), true, ok);
  for (const bad of [
    'http://fcm.googleapis.com/x', // không mã hoá
    'https://fcm.googleapis.com:8443/x', // cổng lạ
    'https://evil.com/fcm.googleapis.com',
    'https://fcm.googleapis.com.evil.com/x',
    'https://127.0.0.1/x',
    'https://user:pw@fcm.googleapis.com/x',
    'not a url',
  ]) assert.equal(diaChiHopLe(bad), false, bad);
  assert.equal(diaChiHopLe('https://127.0.0.1:9000/x', true), true); // chỉ khi chạy thử
});

test('kiểm tra dữ liệu gửi lên: sắp theo giờ, cắt chữ dài, bỏ nhắc quá trễ hoặc quá xa', () => {
  const now = 1_800_000_000_000;
  const r = kiemTraDangKy(
    {
      sub: SUB,
      nhac: [
        { at: now + 2000, title: 'B', body: '' },
        { at: now + 1000, title: 'A'.repeat(500), body: 'x' },
        { at: now - TRE_TOI_DA - 1, title: 'trễ', body: '' },
        { at: now + 500 * 86400000, title: 'xa', body: '' },
      ],
    },
    now,
  );
  assert.equal(r.loi, undefined);
  assert.equal(r.id, idCua(SUB.endpoint));
  assert.deepEqual(r.nhac.map((n) => n.title.length), [160, 1]);
  assert.deepEqual(r.sub, SUB);
  assert.equal(kiemTraDangKy({ sub: { ...SUB, endpoint: 'https://evil.com/x' }, nhac: [] }, now).loi, 'địa chỉ nhận thông báo không hợp lệ');
  assert.equal(kiemTraDangKy({ sub: { ...SUB, keys: { p256dh: 'a b', auth: 'x' } }, nhac: [] }, now).loi, 'khoá không hợp lệ');
  assert.equal(kiemTraDangKy({ sub: SUB, nhac: [{ at: 'mai', title: 'x', body: '' }] }, now).loi, 'lịch nhắc không hợp lệ');
  assert.equal(kiemTraDangKy({ sub: SUB, nhac: new Array(1001).fill({ at: now + 1, title: 'x', body: '' }) }, now).loi, 'lịch nhắc không hợp lệ');
  assert.equal(kiemTraDangKy(null, now).loi, 'thiếu dữ liệu');
});

test('đường dẫn mở khi bấm thông báo: chỉ nhận đường dẫn trong app', () => {
  const now = 1_800_000_000_000;
  const r = kiemTraDangKy(
    {
      sub: SUB,
      nhac: [
        { at: now + 1, title: 'Chùa An Lạc sắp tụng kinh', body: '20:00 · vào Phật đường', url: '/phong-tung?id=an-lac' },
        { at: now + 2, title: 'lạ 1', body: '', url: 'https://evil.example/x' },
        { at: now + 3, title: 'lạ 2', body: '', url: '//evil.example' },
        { at: now + 4, title: 'không có', body: '' },
      ],
    },
    now,
  );
  assert.deepEqual(r.nhac.map((n) => n.url), ['/phong-tung?id=an-lac', undefined, undefined, undefined]);
  assert.equal('url' in r.nhac[1], false);
  for (const u of ['/', '/thanh-duong', '/phong-tung?id=online']) assert.equal(duongDanHopLe(u), true, u);
  for (const u of ['/\\evil', '/a b', 'phong-tung', 123, '/' + 'a'.repeat(200)]) assert.equal(duongDanHopLe(u), false, String(u));
});

test('chia nhắc theo giờ: tới giờ thì gửi, quá trễ thì bỏ, chưa tới thì giữ', () => {
  const now = 1_000_000_000;
  const { gui, giu, bo } = chiaTheoGio(
    [
      { at: now - TRE_TOI_DA - 1, title: 'bỏ' },
      { at: now - 1000, title: 'gửi 1' },
      { at: now, title: 'gửi 2' },
      { at: now + 1, title: 'giữ' },
    ],
    now,
  );
  assert.deepEqual(gui.map((n) => n.title), ['gửi 1', 'gửi 2']);
  assert.deepEqual(giu.map((n) => n.title), ['giữ']);
  assert.equal(bo, 1);
});
