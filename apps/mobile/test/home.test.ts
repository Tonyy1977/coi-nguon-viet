import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CARD_OVERLAP,
  FONT_CAP,
  GEAR_R,
  HEADER_ART,
  ONLINE_GHI_CHU,
  ONLINE_NHAN,
  ONLINE_NUT,
  PEEK,
  amLichPlan,
  emWidth,
  gioLine,
  gioPlan,
  headerGeom,
  homePlan,
  lh,
  obLines,
  typeScale,
  widthScale,
} from '../src/lib/home';
import { TABS, TAB_BAR, tabBarHeight, tabLabelSize } from '../src/lib/tabs';
import { THONG_BAO_MAU, tatCaThongBao } from '../src/lib/thongBao';
import { lunarToday, nextObservance } from '../src/lib/time';

// (tên, rộng, cao, vùng an toàn trên, dưới) tính bằng điểm
const DEVICES: [string, number, number, number, number][] = [
  ['iPhone 17 Pro Max', 440, 956, 62, 34], ['iPhone 17 Pro', 402, 874, 62, 34], ['iPhone 16', 393, 852, 59, 34],
  ['iPhone mini', 375, 812, 50, 34], ['iPhone SE', 375, 667, 20, 0], ['Android 412x915', 412, 915, 48, 24],
  ['Android 384x854', 384, 854, 32, 48], ['Android 360x780', 360, 780, 36, 24], ['Android 360x640', 360, 640, 24, 0],
  ['iPad', 820, 1180, 24, 20],
];
const PHONES = DEVICES.filter(([n]) => n !== 'iPad');
// cỡ chữ của máy: nhỏ, mặc định, lớn, rất lớn (máy của Khoa ~1,235), lớn hơn nữa, trợ năng
const SCALES = [0.85, 1, 1.118, 1.235, 1.353, 2];

const AL_TEXTS = [
  { title: 'Ngày 17 tháng 10', nam: 'Năm Bính Ngọ', r1: 'Mùng 1 tháng 11:', r2: 'còn 14 ngày (9/12)' },
  { title: 'Ngày 29 tháng 12', nam: 'Năm Bính Ngọ', r1: 'Mùng 1 tháng 12:', r2: 'còn 15 ngày (12/12)' },
  { title: 'Ngày 30 tháng 11', nam: 'Năm Đinh Mùi', r1: 'Hôm nay là', r2: 'Rằm tháng Giêng' },
  { title: 'Ngày 9 tháng 11', nam: 'Năm Bính Ngọ', r1: 'Vía Phật A Di Đà:', r2: 'còn 8 ngày (25/12)' },
  { title: 'Ngày 12 tháng 4 nhuận', nam: 'Năm Đinh Mùi', r1: 'Phật nhập Niết bàn:', r2: 'ngày mai (14/3)' },
];
const toi = { solar: { day: 13, month: 12, year: 2026 }, conLai: 18 };

describe('ảnh tiêu đề', () => {
  for (const [name, W, , top] of DEVICES) {
    it(`${name}: cây logo ngay dưới thanh trạng thái, khoảng trắng dư được cắt, nút cài đặt không đè logo`, () => {
      const g = headerGeom(W, top);
      const treeTop = g.top + HEADER_ART.treeTop * g.s;
      // đúng vạch mong muốn: sát đáy đảo/tai thỏ, hoặc ngay dưới thanh trạng thái (không dư khoảng trắng)
      expect(treeTop).toBeCloseTo(top >= 40 ? top - 8 : top + 2, 5);
      // máy có Dynamic Island (đáy đảo ~50 pt): logo không bị che
      if (top >= 59) expect(treeTop).toBeGreaterThanOrEqual(51);
      expect(g.artH).toBeCloseTo((W * HEADER_ART.h) / HEADER_ART.w, 5);
      expect(g.gear.r).toBe(GEAR_R);
      expect(g.gear.cy - g.gear.r).toBeGreaterThanOrEqual(top);
      expect(g.gear.cx + g.gear.r).toBeLessThanOrEqual(W - 8);
      expect(g.gear.cx - g.gear.r).toBeGreaterThan(HEADER_ART.logo.x1 * g.s + 4);
      expect(g.gear.cy + g.gear.r).toBeLessThan(g.total);
    });
  }
});

describe('đo chữ', () => {
  it('ước lượng sát (hơi dư) so với chữ đo thật', () => {
    // đo thật bằng Inter 16 px: 8,70 / 7,74 / 8,21 (đậm) / 12,18 em
    expect(emWidth('còn 14 ngày (9/12)')).toBeGreaterThan(8.6);
    expect(emWidth('còn 14 ngày (9/12)')).toBeLessThan(9.3);
    expect(emWidth('Mùng 1 tháng 11:')).toBeGreaterThan(7.7);
    expect(emWidth('Mùng 1 tháng 11:')).toBeLessThan(8.4);
    expect(emWidth('Ngày 17 tháng 10', true)).toBeGreaterThan(8.2);
    expect(emWidth('Ngày 17 tháng 10', true)).toBeLessThan(9);
    expect(emWidth('13/12/2026 • Còn 18 ngày')).toBeGreaterThan(12.1);
    expect(emWidth('13/12/2026 • Còn 18 ngày')).toBeLessThan(13);
  });
  it('cỡ chữ theo máy có giới hạn', () => {
    expect(typeScale(400, 1)).toBeCloseTo(1, 5);
    expect(typeScale(440, 1.235)).toBeCloseTo(1.1 * FONT_CAP, 5);
    expect(typeScale(360, 0.5)).toBeCloseTo(0.9 * 0.85, 5);
    expect(widthScale(820)).toBe(1.1);
  });
});

describe('ô Âm lịch: mỗi dòng bên phải luôn vừa một dòng', () => {
  for (const [name, W] of DEVICES) {
    for (const fs of SCALES) {
      it(`${name}, cỡ chữ ${fs}`, () => {
        const ts = typeScale(W, fs);
        for (const t of AL_TEXTS) {
          const p = amLichPlan(W, ts, t);
          expect(Math.max(emWidth(t.r1), emWidth(t.r2)) * p.rgt).toBeLessThanOrEqual(p.rightW + 0.5);
          expect(emWidth(t.title, true) * p.ttl).toBeLessThanOrEqual(p.leftW + 0.5);
          // chỉ trường hợp hiếm (tháng nhuận + tên lễ dài) mới thu chữ nhiều hơn
          const rare = t.title.includes('nhuận');
          expect(p.rgt).toBeGreaterThanOrEqual(13.5 * ts * (rare ? 0.7 : 0.85) - 1e-9);
          expect(p.ttl).toBeGreaterThanOrEqual(20 * ts * (rare ? 0.6 : 0.75) - 1e-9);
        }
      });
    }
  }
  it('máy của Khoa (Pro Max, chữ ~1,235): "Mùng 1 tháng 11:" không xuống dòng, chữ không quá nhỏ', () => {
    const p = amLichPlan(440, typeScale(440, 1.235), AL_TEXTS[0]);
    expect(emWidth('còn 14 ngày (9/12)') * p.rgt).toBeLessThanOrEqual(p.rightW);
    expect(p.rgt).toBeGreaterThan(13.5);
  });
});

describe('ô giỗ: đủ 3 dòng, không sát mép', () => {
  for (const [name, W] of DEVICES) {
    for (const fs of SCALES) {
      it(`${name}, cỡ chữ ${fs}`, () => {
        const ts = typeScale(W, fs);
        for (const ten of ['Ba', 'Ông Nội', 'Bà Ngoại Nguyễn Thị Lan']) {
          const p = gioPlan(W, ts, { title: `Giỗ ${ten}`, full: gioLine(toi), short: gioLine(toi, false) });
          const text = lh(p.lab) + 1 + lh(p.ttl, 1.15) + 1 + lh(p.date);
          expect((p.h - text) / 2).toBeGreaterThanOrEqual(10);
          // hình (đã nối nền phía trên) phủ kín ô
          expect(p.imgH).toBeGreaterThanOrEqual(p.h);
          expect(emWidth(p.dateText) * p.date).toBeLessThanOrEqual(p.textW + 0.5);
          if (ten !== 'Bà Ngoại Nguyễn Thị Lan') expect(emWidth(`Giỗ ${ten}`, true) * p.ttl).toBeLessThanOrEqual(p.textW + 0.5);
        }
      });
    }
  }
  it('Pro Max chữ mặc định còn chỗ ghi cả năm; chữ lớn thì bỏ năm', () => {
    const t = { title: 'Giỗ Ba', full: gioLine(toi), short: gioLine(toi, false) };
    expect(gioPlan(440, typeScale(440, 1), t).dateText).toBe('13/12/2026 • Còn 18 ngày');
    expect(gioPlan(440, typeScale(440, 1.235), t).dateText).toBe('13/12 • Còn 18 ngày');
  });
});

describe('banner Đi chùa online / Đi lễ online (dưới ô giỗ)', () => {
  for (const [name, W, H, top, bot] of PHONES) {
    for (const fs of SCALES) {
      it(`${name}, cỡ chữ ${fs}: cao gấp đôi hàng nút cũ, tên / ghi chú / nhãn vừa một dòng; máy thường vẫn đủ 3 thông báo`, () => {
        const p = homePlan({
          W,
          H,
          insetTop: top,
          insetBottom: bot,
          fontScale: fs,
          amLich: AL_TEXTS[0],
          gio: { title: 'Giỗ Ba', full: gioLine(toi), short: gioLine(toi, false) },
        });
        const o = p.online;
        // cao gấp đôi hàng nút cũ (88); máy thấp 80; bản gọn 64 chỉ ở máy rất thấp (iPhone SE, Android 640)
        expect(o.h).toBe(o.gon ? 64 : Math.round((p.level >= 2 ? 80 : 88) * Math.max(1, p.w)));
        if (o.gon) expect(H).toBeLessThan(700);
        expect(2 * o.btnW + 7).toBeCloseTo(W - 24, 5);
        for (const t of ONLINE_NUT) expect(emWidth(t, true) * o.title).toBeLessThanOrEqual(o.textW + 1e-9);
        for (const t of ONLINE_GHI_CHU) expect(emWidth(t) * o.note).toBeLessThanOrEqual(o.noteW + 1e-9);
        // mũi tên › ở góc phải dưới: ngang dòng ghi chú, ghi chú không chạm mũi tên, mũi tên không lọt ra ngoài đáy banner
        expect(o.padH + o.noteW + 4).toBeLessThanOrEqual(o.btnW - o.chevR - o.chev + 1e-9);
        expect(o.chevBottom + o.chev / 2).toBeCloseTo(o.padV + lh(o.note) / 2, 5);
        expect(o.chevBottom).toBeGreaterThanOrEqual(o.padV - 3);
        expect(o.chev).toBeGreaterThanOrEqual(15);
        if (!o.gon) for (const t of ONLINE_NHAN) expect(emWidth(t, true) * o.chip).toBeLessThanOrEqual(o.chipRoom + 1e-9);
        // nhãn ở trên, tên + ghi chú ở dưới: không chồng nhau, không tràn banner
        expect(o.topRow + (o.gon ? 0 : 4) + lh(o.title, 1.15) + lh(o.note) + 2 * o.padV).toBeLessThanOrEqual(o.h);
        // tên vẫn to hơn chữ nút cũ ở máy thường
        if (H >= 780 && fs >= 1) expect(o.title).toBeGreaterThanOrEqual(14.5);
        // máy thường đủ 3 thông báo; máy thấp 2; Android 640 còn 1 để vẫn lộ hàng Gia đình / Tộc họ / Văn hoá
        if (H >= 780) expect(p.notices.count).toBe(3);
        else if (H >= 700) expect(p.notices.count).toBeGreaterThanOrEqual(2);
        else expect(p.notices.count).toBeGreaterThanOrEqual(1);
      });
    }
  }
  it('máy của Khoa (Pro Max, chữ ~1,235): đủ 3 thông báo, banner cao gấp đôi trở lên, tên banner to', () => {
    const p = homePlan({
      W: 440,
      H: 956,
      insetTop: 62,
      insetBottom: 34,
      fontScale: 1.235,
      amLich: AL_TEXTS[0],
      gio: { title: 'Giỗ Ba', full: gioLine(toi), short: gioLine(toi, false) },
    });
    expect(p.level).toBeLessThanOrEqual(1);
    expect(p.notices.count).toBe(3);
    expect(p.online.h).toBeGreaterThanOrEqual(88);
    expect(p.online.title).toBeGreaterThanOrEqual(18);
  });
});

describe('màn hình đầu tiên: lộ phần trên hàng Gia đình / Tộc họ / Văn hoá', () => {
  for (const [name, W, H, top, bot] of PHONES) {
    for (const fs of SCALES) {
      it(`${name}, cỡ chữ ${fs}`, () => {
        const p = homePlan({
          W,
          H,
          insetTop: top,
          insetBottom: bot,
          fontScale: fs,
          amLich: AL_TEXTS[0],
          gio: { title: 'Giỗ Ba', full: gioLine(toi), short: gioLine(toi, false) },
        });
        expect(p.tilesTop + PEEK).toBeLessThanOrEqual(p.visibleBottom);
        expect(p.tilesTop).toBeCloseTo(p.header.total - CARD_OVERLAP + p.al.h + p.gap + p.gio.h + p.gap + p.online.h + p.gap + p.notices.h + p.gap, 5);
        // máy thường (cao từ 780) với chữ tới 1,235 không cần thu gọn quá mức 2 (vẫn đủ 3 thông báo)
        if (H >= 780 && fs <= 1.235) expect(p.level).toBeLessThanOrEqual(2);
      });
    }
  }
  it('máy của Khoa (Pro Max): chữ mặc định giữ mô tả thông báo 2 dòng; chữ ~1,235 thì 1 dòng để banner online cao gấp đôi', () => {
    const plan = (fontScale: number) =>
      homePlan({
        W: 440,
        H: 956,
        insetTop: 62,
        insetBottom: 34,
        fontScale,
        amLich: AL_TEXTS[0],
        gio: { title: 'Giỗ Ba', full: gioLine(toi), short: gioLine(toi, false) },
      });
    expect(plan(1).notices.descLines).toBe(2);
    expect(plan(1.235).notices.descLines).toBe(1);
    expect(plan(1.235).notices.title).toBeCloseTo(14.5 * 1.1 * FONT_CAP, 5);
  });
  it('thanh tab', () => {
    expect(tabBarHeight(34)).toBe(6 + 58 + 8 + 26);
    expect(tabBarHeight(0)).toBe(6 + 58 + 8 + 10);
    for (const [, W] of DEVICES) {
      for (const fs of SCALES) {
        const size = tabLabelSize(W, fs);
        const itemW = (W - 2 * TAB_BAR.padSide - 2 * (TAB_BAR.pad + TAB_BAR.border)) / 5;
        for (const t of Object.values(TABS)) expect(emWidth(t.label, true) * size).toBeLessThanOrEqual(itemW - 6 + 1e-9);
        expect(size).toBeLessThanOrEqual(12 * FONT_CAP + 1e-9);
      }
    }
    expect(tabLabelSize(440, 1)).toBe(12);
  });
});

describe('chữ trong ô Âm lịch và ô giỗ', () => {
  it('ngày 25/11/2026 khớp ảnh thiết kế: 17 tháng 10 Bính Ngọ, Mùng 1 tháng 11 còn 14 ngày (9/12)', () => {
    const now = new Date(2026, 10, 25, 9, 0);
    const { lunar, canChi } = lunarToday(now);
    expect([lunar.day, lunar.month, canChi]).toEqual([17, 10, 'Bính Ngọ']);
    expect(obLines(nextObservance(now))).toEqual(['Mùng 1 tháng 11:', 'còn 14 ngày (9/12)']);
    // theo tôn giáo: Công giáo thấy lễ Công giáo, tên dài được rút gọn
    expect(obLines(nextObservance(now, 'cong'))).toEqual(['Mùa Vọng:', 'còn 4 ngày (29/11)']);
    expect(obLines(nextObservance(new Date(2026, 9, 30, 9, 0), 'cong'))).toEqual(['Lễ Các Thánh:', 'còn 2 ngày (1/11)']);
    expect(obLines(nextObservance(new Date(2026, 10, 1, 9, 0), 'cong'))).toEqual(['Hôm nay là', 'Lễ Các Thánh']);
    expect(obLines(nextObservance(new Date(2026, 10, 2, 9, 0), 'cong'))).toEqual(['Hôm nay là', 'Lễ Các Linh Hồn']);
    // sau 15/8 lễ Công giáo kế tiếp là 1/11, ở giữa có Trung Thu (lễ chung): vẫn tìm ra, không bỏ trống ô
    expect(obLines(nextObservance(new Date(2026, 7, 16, 9, 0), 'cong'))).toEqual(['Tết Trung Thu:', 'còn 40 ngày (25/9)']);
    expect(obLines(nextObservance(new Date(2026, 8, 26, 9, 0), 'cong'))).toEqual(['Lễ Các Thánh:', 'còn 36 ngày (1/11)']);
  });
  it('hôm nay, ngày mai, tên lễ dài được rút gọn', () => {
    const base = { solar: { day: 23, month: 11, year: 2026 }, lunar: { month: 10 }, observances: [{ kind: 'monthly', nameVi: 'Rằm' }] };
    expect(obLines({ ...base, days: 0 })).toEqual(['Hôm nay là', 'Rằm tháng 10']);
    expect(obLines({ ...base, days: 1 })).toEqual(['Rằm tháng 10:', 'ngày mai (23/11)']);
    expect(obLines({ ...base, days: 3, observances: [{ kind: 'annual', nameVi: 'Phật Đản' }] })).toEqual(['Phật Đản:', 'còn 3 ngày (23/11)']);
    expect(obLines({ ...base, days: 3, observances: [{ kind: 'annual', id: 'quan-am-dan-sinh', nameVi: 'Vía Quan Thế Âm đản sinh' }] })).toEqual([
      'Vía Quan Âm:',
      'còn 3 ngày (23/11)',
    ]);
    expect(obLines(null)).toBeNull();
  });
  it('dòng ngày giỗ', () => {
    expect(gioLine(toi)).toBe('13/12/2026 • Còn 18 ngày');
    expect(gioLine(toi, false)).toBe('13/12 • Còn 18 ngày');
    expect(gioLine({ solar: { day: 5, month: 1, year: 2027 }, conLai: 0 })).toBe('05/01/2027 • Hôm nay');
    expect(gioLine({ solar: { day: 5, month: 1, year: 2027 }, conLai: 1 })).toBe('05/01/2027 • Ngày mai');
  });
});

describe('thông báo', () => {
  it('trang chủ có 3 thông báo mẫu theo ảnh thiết kế', () => {
    expect(THONG_BAO_MAU.map((t) => t.loai)).toEqual(['chua', 'toc-ho', 'van-hoa']);
  });
  it('Xem tất cả: thêm bài của chùa đang theo dõi, không lặp bài rằm An Lạc', () => {
    expect(tatCaThongBao([])).toHaveLength(3);
    const all = tatCaThongBao(['an-lac', 'tu-bi']);
    expect(all.map((t) => t.id)).toEqual(['tb-an-lac', 'tb-ho-nguyen', 'tb-hoi-an', 'p2']);
    expect(all[3].templeId).toBe('tu-bi');
  });
});

describe('tab', () => {
  it('đúng 5 tab theo thiết kế, mỗi tab có file màn hình', () => {
    const files = readdirSync(join(__dirname, '../src/app/(tabs)'))
      .filter((f) => f.endsWith('.tsx') && f !== '_layout.tsx')
      .map((f) => f.replace(/\.tsx$/, ''))
      .sort();
    expect(files).toEqual(Object.keys(TABS).sort());
    expect(Object.values(TABS).map((t) => t.label)).toEqual(['Trang chủ', 'Thờ phụng', 'Tôn giáo', 'Lịch âm', 'Tôi']);
  });
});
