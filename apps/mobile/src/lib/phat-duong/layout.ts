import { COLS, ROWS } from '../presence';
import type { Pt, Seg } from './plan';

/**
 * Bố cục Phật đường 3D (chép từ bản thử Phatduong3D): nệm lạy phía trên, 4 hàng x 8 chỗ, lối giữa, cửa phía dưới.
 * Mọi số đo của sảnh là "điểm thiết kế". Một bản vẽ chung cho mọi máy: cả sảnh co giãn đều (không méo) cho vừa vùng trên màn hình;
 * phần chênh lệch về tỉ lệ dồn vào khoảng cách giữa các ghế / các hàng (có giới hạn), còn dư nữa thì là sàn.
 * Phía trên nệm lạy là ảnh trang trí (bậc thềm phát sáng, đèn lồng, chậu sen) nối liền khung phát với sảnh.
 */
// Phân luồng: lối giữa rộng gấp 2,5 (36 -> 90) chia 3 làn; nệm nhích sát lại (54 -> 47,25) để bề ngang sảnh giữ nguyên 492.
export const CELL_W = 47.25; // bề ngang một chỗ (chuẩn)
export const CELL_H = 46;
export const LANE = 26; // khoảng cách giữa hai hàng (chuẩn)
export const MAT_H = 60;
export const AISLE = 90;
export const SIDE = 12; // lề hai bên khối ghế
export const BOTTOM = 8;
/** Bề ngang sảnh chuẩn (điểm thiết kế). */
export const HALL_W = COLS * CELL_W + AISLE + 2 * SIDE;
/** Vùng sảnh dư so với hình chuẩn: ghế giãn ngang tối đa 15%, hàng giãn dọc thêm tối đa 12. */
export const CELL_W_MAX = CELL_W * 1.15;
export const LANE_MAX = LANE + 12;
/** Cỡ lớn nhất so với bản thiết kế (máy tính bảng): khung hình người vẫn đủ nét. */
export const K_MAX = 1.3;
/** Từ ghế ra lối (hoặc từ lối vào ghế) đi chéo, người quay ngang suốt. */
export const DIAG = 18;
/** Lối giữa 3 làn: làn giữa (đi vào, lên thảm lạy) ở chính giữa; hai làn bên (đi xuống, ra cửa) cách tâm 30, sát khối nệm bên đó. */
export const LANE_DX = 30;
/** Thảm lạy 5 chỗ cách nhau 46: hai chỗ bên trái cho người ngồi khối trái, hai bên phải cho khối phải, chỗ giữa dành cho mình. */
export const SPOT_DX = 46;
/** Chỗ người khác đứng chờ ở làn giữa khi chỗ lạy bên mình đã đủ người (dưới mép thảm lạy). */
export const QUEUE_DY = 30;
/** Cửa ở mép dưới sảnh: người vào / ra đi từ (tới) điểm thấp hơn mép dưới chừng này, đủ cho cả người (kể cả đầu) khuất hẳn
 *  sau mép (người cao nhất: 520 x 0,18 x 1,08 = 101 điểm), nên vào thì hiện dần từ đầu xuống, ra thì bị che dần tới hết đầu. */
export const OUTSIDE = 110;
/** Người rời chỗ (đã bái xong, đang đi ra) cách chỗ đặt chân trên nệm quá bấy nhiêu (đã bước khỏi nệm vài bước) thì nệm
 *  trống lại cho người khác chọn. Mặt nệm rộng 36 (tới mép 18). */
export const FREE_DIST = 30;
/** Người đi vào chỗ tới gần nệm của mình chừng này (sắp bước lên nệm) thì cầm cuốn kinh giữ chỗ lên. */
export const PICK_DIST = 24;
/** Chân `p` đã cách chỗ đặt chân trên nệm `foot` đủ xa (FREE_DIST) chưa. */
export const offSeat = (foot: { x: number; y: number }, p: { x: number; y: number }) => Math.hypot(p.x - foot.x, p.y - foot.y) > FREE_DIST;
/** Lớp vẽ (zIndex) theo chiều sâu: hàng nệm r là (2r + 1) x Z_STEP; người đứng / đi giữa các hàng là 2k x Z_STEP cộng thêm
 *  toạ độ chân (người ở thấp hơn, gần mắt nhìn hơn, vẽ đè lên người ở cao hơn khi cùng nằm giữa hai hàng). */
export const Z_STEP = 1000;
/** Mép trên bồ đoàn cao hơn chỗ đặt chân 7; lấy dư 3 để chân vừa chạm nệm là người đã ở trên nệm. */
export const CUSH_TOP = 10;
/** Ảnh nệm lạy cao 64 tính từ oy; hình oval từ oy + 10 tới oy + 50; người đứng lạy đặt chân ở oy + 56. */
export const MAT_OVAL = 10;
/** Từ mép trên oval nệm lạy tới đáy sảnh (điểm thiết kế), với khoảng hàng chuẩn. */
export const BELOW_MAT = MAT_H - MAT_OVAL + ROWS * (CELL_H + LANE) + BOTTOM;

/**
 * Ảnh trang trí phía trên sảnh: tỉ lệ cao/rộng và các mốc tính theo chiều cao ảnh.
 * step: chân bậc thềm (nệm lạy nằm ngay dưới); lantern: đỉnh đèn lồng (hàng nút Sen phải nằm trên mức này);
 * crop: phần trên cùng được phép khuất (đã mờ gần hết vào nền tối); floor: sàn gỗ bắt đầu ở đây (ảnh còn đục hẳn).
 */
export const DECOR = { ar: 887 / 1774, step: 0.626, lantern: 0.34, crop: 0.08, floor: 0.45 };
/** Hàng nút Sen nằm đè lên phần tường tối của ảnh trang trí (điểm màn hình, tính từ đỉnh sân khấu). */
export const SEN_ROW = { top: 10, h: 40, gap: 4 };
/** Máy màn thấp: sảnh nhỏ hơn cỡ kGood thì thu khung phát lại (giữ 16:9, nằm giữa), không nhỏ hơn minScale bề ngang. */
export const VIDEO = { kGood: 0.62, minScale: 0.7 };

/** Mép trên oval nệm lạy cao nhất có thể (điểm màn hình, tính từ đỉnh sân khấu) khi sân khấu rộng W. */
export function matTopMin(W: number) {
  const h = W * DECOR.ar;
  const decorTop = Math.max(SEN_ROW.top + SEN_ROW.h + SEN_ROW.gap - DECOR.lantern * h, -DECOR.crop * h);
  return decorTop + DECOR.step * h + 2;
}
/** Chiều cao sân khấu cần để sảnh đạt cỡ k. */
export const stageHeightFor = (W: number, k: number) => matTopMin(W) + k * BELOW_MAT;
/**
 * Tỉ lệ khung phát (1 = đủ bề ngang) cho sân khấu rộng W, cao Hs khi khung phát đủ cỡ; videoH là chiều cao khung phát đủ cỡ.
 * Chỉ thu nhỏ khi sảnh sẽ nhỏ hơn VIDEO.kGood.
 */
export function videoScaleFor(W: number, Hs: number, videoH: number) {
  const need = stageHeightFor(W, Math.min(VIDEO.kGood, W / HALL_W)) - Hs;
  return Math.min(1, Math.max(VIDEO.minScale, 1 - Math.max(0, need) / videoH));
}

/**
 * Bố cục sân khấu (vùng dưới hai tab tới thanh nút dưới) rộng W, cao Hs (điểm màn hình): cỡ sảnh k, bố cục sảnh
 * (điểm thiết kế, vẽ rồi phóng theo k), vị trí ảnh trang trí và mép trên sàn gỗ (điểm màn hình).
 */
export function stageFit(W: number, Hs: number) {
  const top = matTopMin(W);
  const k = Math.max(0.05, Math.min(K_MAX, W / HALL_W, (Hs - top) / BELOW_MAT));
  const Wd = W / k, Hd = Hs / k;
  const cellW = Math.min(CELL_W_MAX, Math.max(CELL_W, (Wd - AISLE - 2 * SIDE) / COLS));
  const avail = (Hs - top) / k; // từ mép trên oval nệm lạy (cao nhất) tới đáy, điểm thiết kế
  const lane = Math.min(LANE_MAX, Math.max(LANE, (avail - (MAT_H - MAT_OVAL) - BOTTOM - ROWS * CELL_H) / ROWS));
  const extra = Math.max(0, avail - (MAT_H - MAT_OVAL + ROWS * (CELL_H + lane) + BOTTOM));
  const oy = top / k + extra / 2 - MAT_OVAL; // mép trên ảnh nệm lạy: còn dư thì chia đều trên dưới
  const L = hallLayout(Wd, Hd, cellW, lane, oy);
  const h = W * DECOR.ar;
  const decorTop = (oy + MAT_OVAL) * k - 2 - DECOR.step * h; // chân bậc thềm nằm ngay trên oval nệm lạy
  return { k, L, decor: { top: decorTop, w: W, h }, floorTop: decorTop + DECOR.floor * h };
}

export type Node = number | 'door' | 'mat';
export type HallLayout = ReturnType<typeof hallLayout>;

/**
 * Bố cục sảnh rộng `W`, cao `roomH` (điểm thiết kế); `oy` là mép trên ảnh nệm lạy (bỏ trống thì đặt nệm lạy + các hàng ở giữa).
 * Sàn gỗ phủ kín; cửa ở mép dưới.
 */
export function hallLayout(W: number, roomH: number, cellW = CELL_W, lane = LANE, oy?: number) {
  cellW = Math.min(cellW, (W - 2 * SIDE - AISLE) / COLS); // vùng hẹp hơn sảnh chuẩn (chỉ khi gọi thẳng): ghế khít lại
  const contentH = MAT_H + ROWS * (CELL_H + lane) + BOTTOM;
  if (oy === undefined) oy = Math.round((Math.max(roomH, contentH) - contentH) / 2);
  roomH = Math.max(roomH, oy + contentH);
  const gx = (W - (COLS * cellW + AISLE)) / 2;
  const rowOf = (i: number) => Math.floor(i / COLS);
  const cellX = (idx: number) => gx + (idx % COLS) * cellW + (idx % COLS >= COLS / 2 ? AISLE : 0);
  const rowY = (r: number) => oy + MAT_H + r * (CELL_H + lane);
  const ax = gx + (COLS / 2) * cellW + AISLE / 2;
  const seatFoot = (idx: number): Pt => ({ x: cellX(idx) + cellW / 2, y: rowY(rowOf(idx)) + CELL_H - 8 });
  /** Lối đi ngay sau lưng hàng ghế (chân người đi vẫn ở trên đầu hàng dưới). */
  const laneY = (r: number) => rowY(r) + CELL_H + 4;
  const door: Pt = { x: ax, y: roomH - 4 };
  const mat: Pt = { x: ax, y: oy + MAT_H - 4 };
  // ---- Phân luồng ----
  /** Khối nệm của chỗ idx: -1 = khối trái, 1 = khối phải. */
  const sideOf = (idx: number): -1 | 1 => (idx % COLS < COLS / 2 ? -1 : 1);
  /** Tâm làn trong lối giữa: 0 = làn giữa (đi vào), -1 / 1 = làn bên trái / phải (đi xuống). */
  const laneX = (side: -1 | 0 | 1) => ax + side * LANE_DX;
  /** Trong lối giữa hai dãy (sau lưng dãy r): làn sát lưng dãy để vào chỗ, làn giữa hai dãy để rời chỗ. */
  const yIn = (r: number) => laneY(r);
  const yOut = (r: number) => laneY(r) + Math.max(11, lane / 2);
  /** Chỗ lạy thứ j (-2..2) trên thảm lạy: chân đứng ngay mép dưới thảm. */
  const spot = (j: number): Pt => ({ x: ax + j * SPOT_DX, y: mat.y });
  const queue: Pt = { x: ax, y: mat.y + QUEUE_DY };

  /**
   * Đường đi của chân người. Không bao giờ len qua giữa hai người đang ngồi:
   * cùng hàng thì đi theo lối sau lưng hàng đó; sang hàng kề bên thì đi theo lối giữa hai hàng
   * (xuống hàng dưới: lùi ra lối sau lưng, đi ngang tới trước chỗ mới, bước xuống vào chỗ; lên hàng trên:
   * bước thẳng lên lối trước mặt, đi ngang tới sau chỗ mới rồi bước chéo vào); cách từ hai hàng trở lên thì đi ra lối giữa.
   */
  function pathBetween(from: Node, to: Node): Pt[] {
    const pts: Pt[] = [];
    const spot = (n: 'door' | 'mat') => (n === 'door' ? door : mat);
    if (typeof from === 'number' && typeof to === 'number' && rowOf(from) === rowOf(to)) {
      const f = seatFoot(from), t = seatFoot(to), y = laneY(rowOf(from)), sx = Math.sign(t.x - f.x);
      if (Math.abs(t.x - f.x) < 2 * DIAG + 4) pts.push(f, { x: (f.x + t.x) / 2, y }, t);
      else pts.push(f, { x: f.x + sx * DIAG, y }, { x: t.x - sx * DIAG, y }, t);
    } else if (typeof from === 'number' && typeof to === 'number' && Math.abs(rowOf(from) - rowOf(to)) === 1) {
      const f = seatFoot(from), t = seatFoot(to), y = laneY(Math.min(rowOf(from), rowOf(to))), sx = Math.sign(t.x - f.x) || 1;
      const sameCol = Math.abs(t.x - f.x) < 2 * DIAG + 4;
      // (cùng cột, xuống hàng dưới: quay lại rồi bước thẳng xuống chỗ ngay dưới)
      if (rowOf(to) > rowOf(from)) pts.push(f, ...(sameCol ? [] : [{ x: f.x + sx * DIAG, y }, { x: t.x, y }]), t);
      else pts.push(f, ...(sameCol ? [] : [{ x: f.x, y }, { x: t.x - sx * DIAG, y }]), t);
    } else {
      if (typeof from === 'number') {
        const f = seatFoot(from), y = laneY(rowOf(from));
        pts.push(f, { x: f.x + Math.sign(ax - f.x) * DIAG, y }, { x: ax, y });
      } else pts.push(spot(from));
      if (typeof to === 'number') {
        const t = seatFoot(to), y = laneY(rowOf(to));
        pts.push({ x: ax, y }, { x: t.x - Math.sign(t.x - ax) * DIAG, y }, t);
      } else pts.push(spot(to));
    }
    return pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 0.5);
  }

  // Chiều sâu: hàng r có z = 2r+1; người đi có z = 2 x (số hàng mà chân người đi đã tới mép trên bồ đoàn của hàng đó).
  // Lấy mép trên bồ đoàn (không phải chỗ đặt chân): bước xuống vào chỗ từ phía trước thì chân vừa chạm nệm là đã đứng trên nệm.
  const footLine = (r: number) => rowY(r) + CELL_H - 8 - CUSH_TOP;
  const zFor = (y: number) => {
    let k = 0;
    for (let r = 0; r < ROWS; r++) if (footLine(r) <= y + 0.5) k = r + 1;
    return 2 * k;
  };
  /** zIndex chi tiết của người có chân ở y (xem Z_STEP). */
  const zAt = (y: number) => zFor(y) * Z_STEP + Math.min(Z_STEP - 1, Math.max(1, Math.round(y)));
  /** zIndex của hàng nệm r. */
  const seatZ = (r: number) => (2 * r + 1) * Z_STEP;
  /** Điểm ngoài cửa (dưới mép sảnh) thẳng hàng với x. */
  const outside = (x: number): Pt => ({ x, y: roomH + OUTSIDE });
  /** Các mốc đổi z khi đi theo `pts` (lúc chân bước qua mép nệm một hàng). `timeAt(s)`: thời điểm đã đi được quãng s. */
  const zSteps = (pts: Pt[], timeAt: (s: number) => number) => {
    const out: { t: number; z: number }[] = [];
    let s0 = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len > 1e-6)
        for (let r = 0; r < ROWS; r++) {
          const Y = footLine(r) - 0.5; // zFor đổi khi chân vượt qua mức này (tính cả lúc dừng đúng trên mức)
          const inP = p.y >= Y, inQ = q.y >= Y;
          if (inP !== inQ) {
            const u = Math.min(1, Math.max(0, (Y - p.y) / (q.y - p.y)));
            out.push({ t: timeAt(s0 + u * len), z: zFor(inQ ? Y + 0.01 : Y - 0.01) });
          }
        }
      s0 += len;
    }
    return out.sort((a, b) => a.t - b.t);
  };

  return { W, roomH, oy, cellW, lane, gx, cellX, rowY, rowOf, ax, seatFoot, laneY, door, mat, pathBetween, footLine, zFor, zAt, seatZ, zSteps, sideOf, laneX, yIn, yOut, spot, queue, outside };
}

/** Thời điểm đi được quãng s khi đi đều trên cả đường (chặng rẽ). */
export function linTimeAt(pts: Pt[], ms: number) {
  const tot = pts.slice(1).reduce((a, q, i) => a + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
  return (s: number) => (tot > 0 ? (ms * s) / tot : 0);
}

/** Thời điểm đi được quãng s theo hồ sơ tốc độ của chặng đi thẳng (chậm dần / nhanh dần đều). */
export function profTimeAt(start: Pt, prof: Seg[]) {
  return (s: number) => {
    let t = 0, acc = 0, p = start;
    for (const g of prof) {
      const len = Math.hypot(g.to.x - p.x, g.to.y - p.y);
      if (acc + len >= s - 1e-6) {
        const F = len > 1e-9 ? Math.min(1, Math.max(0, (s - acc) / len)) : 1, a = g.vs, b = g.ve;
        const u = Math.abs(b - a) < 1e-6 ? F : (-a + Math.sqrt(Math.max(0, a * a + (b * b - a * a) * F))) / (b - a);
        return t + g.ms * Math.min(1, Math.max(0, u));
      }
      t += g.ms; acc += len; p = g.to;
    }
    return t;
  };
}

/** Quãng đường đã đi theo thời gian u (0..1) khi tốc độ đổi đều từ a tới b (so với tốc độ đi đều). */
export const accel = (a: number, b: number) => (u: number) => (2 * a * u + (b - a) * u * u) / (a + b);
