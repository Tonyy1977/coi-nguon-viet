import type { Pt } from '@/lib/phat-duong/plan';
import { COLS, ROWS } from './presence';

// đi thẳng / rẽ tính thời gian như Phật đường (cùng hàm)
export { accel, linTimeAt, profTimeAt } from '@/lib/phat-duong/layout';

/**
 * Bố cục Thánh đường online (chuyển từ bản thử Thanhduong3D): cung thánh (ảnh trang trí) phía trên, 4 hàng ghế quỳ x 8 chỗ (4 chỗ, lối giữa, 4 chỗ), cửa phía dưới.
 * Mọi số đo là "điểm thiết kế". Cả sảnh co giãn đều (không méo) cho vừa vùng trên màn hình, như Phật đường;
 * chênh lệch tỉ lệ dồn vào khoảng cách ghế / hàng (có giới hạn), còn dư nữa thì là sàn.
 *
 * Đi lại như ở nhà thờ: từ cửa đi lên lối giữa, cúi mình chào bàn thờ ở đầu hàng ghế, rẽ vào lối trước mặt hàng ghế
 * (khoảng giữa bục quỳ của ghế trên và mặt ghế của mình), đi ngang tới chỗ, quay lên bàn thờ, quỳ rồi ngồi.
 * Không ai đi qua lưng ghế: đổi sang hàng khác thì ra lối giữa.
 */
export const CELL_W = 54; // bề ngang một chỗ (chuẩn)
export const CELL_H = 46;
export const LANE = 26; // khoảng cách giữa hai hàng ghế (chuẩn)
export const AISLE = 36;
export const SIDE = 12; // lề hai bên khối ghế
export const FRONT = 40; // từ chân bậc cung thánh tới mép trên hàng ghế đầu
export const ENTRY = 60; // khoảng trống ở cửa, sau hàng ghế cuối: hai bình nước thánh
/** Bề ngang sảnh chuẩn (điểm thiết kế). */
export const HALL_W = COLS * CELL_W + AISLE + 2 * SIDE;
/** Vùng sảnh dư so với hình chuẩn: ghế giãn ngang tối đa 15%, hàng giãn dọc thêm tối đa 12. */
export const CELL_W_MAX = CELL_W * 1.15;
export const LANE_MAX = LANE + 12;
/** Cỡ lớn nhất so với bản thiết kế (máy tính bảng): khung hình người vẫn đủ nét. */
export const K_MAX = 1.3;
/** Từ ghế ra lối (hoặc từ lối vào ghế) đi chéo, người quay ngang suốt. */
export const DIAG = 18;
/** Từ chân bậc cung thánh tới đáy sảnh (điểm thiết kế), với khoảng hàng chuẩn. */
export const BELOW_STEP = FRONT + ROWS * (CELL_H + LANE) + ENTRY;

/**
 * Ảnh cung thánh phía trên sảnh: tỉ lệ cao/rộng và các mốc tính theo chiều cao ảnh.
 * step: chân bậc thềm thấp nhất (hàng ghế bắt đầu dưới đây); lantern: đỉnh ngọn nến cao nhất (hàng nút Khu phải nằm trên mức này);
 * crop: phần trên cùng được phép khuất (tối hẳn); floor: sàn đá bắt đầu ở đây (ảnh còn đục hẳn, mép dưới ảnh mờ dần vào sàn).
 */
export const DECOR = { ar: 887 / 1774, step: 0.665, lantern: 0.2, crop: 0.08, floor: 0.62 };
/** Hàng nút Khu nằm đè lên phần tường tối của ảnh cung thánh (điểm màn hình, tính từ đỉnh sân khấu). */
export const SEN_ROW = { top: 10, h: 40, gap: 4 };
/** Máy màn thấp: sảnh nhỏ hơn cỡ kGood thì thu khung phát lại (giữ 16:9, nằm giữa), không nhỏ hơn minScale bề ngang. */
export const VIDEO = { kGood: 0.62, minScale: 0.7 };

/** Chân bậc cung thánh cao nhất có thể (điểm màn hình, tính từ đỉnh sân khấu) khi sân khấu rộng W. */
export function stepTopMin(W: number) {
  const h = W * DECOR.ar;
  const decorTop = Math.max(SEN_ROW.top + SEN_ROW.h + SEN_ROW.gap - DECOR.lantern * h, -DECOR.crop * h);
  return decorTop + DECOR.step * h;
}
/** Chiều cao sân khấu cần để sảnh đạt cỡ k. */
export const stageHeightFor = (W: number, k: number) => stepTopMin(W) + k * BELOW_STEP;
/** Tỉ lệ khung phát (1 = đủ bề ngang); chỉ thu nhỏ khi sảnh sẽ nhỏ hơn VIDEO.kGood. */
export function videoScaleFor(W: number, Hs: number, videoH: number) {
  const need = stageHeightFor(W, Math.min(VIDEO.kGood, W / HALL_W)) - Hs;
  return Math.min(1, Math.max(VIDEO.minScale, 1 - Math.max(0, need) / videoH));
}

/** Bố cục sân khấu rộng W, cao Hs (điểm màn hình): cỡ sảnh k, bố cục sảnh (điểm thiết kế), vị trí ảnh cung thánh và mép trên sàn. */
export function stageFit(W: number, Hs: number) {
  const top = stepTopMin(W);
  const k = Math.max(0.05, Math.min(K_MAX, W / HALL_W, (Hs - top) / BELOW_STEP));
  const Wd = W / k, Hd = Hs / k;
  const cellW = Math.min(CELL_W_MAX, Math.max(CELL_W, (Wd - AISLE - 2 * SIDE) / COLS));
  const avail = (Hs - top) / k; // từ chân bậc (cao nhất) tới đáy, điểm thiết kế
  const lane = Math.min(LANE_MAX, Math.max(LANE, (avail - FRONT - ENTRY - ROWS * CELL_H) / ROWS));
  const extra = Math.max(0, avail - (FRONT + ROWS * (CELL_H + lane) + ENTRY));
  const oy = top / k + extra / 2; // chân bậc: còn dư thì chia đều trên dưới
  const L = hallLayout(Wd, Hd, cellW, lane, oy);
  const h = W * DECOR.ar;
  const decorTop = oy * k - DECOR.step * h;
  return { k, L, decor: { top: decorTop, w: W, h }, floorTop: decorTop + DECOR.floor * h };
}

export type HallLayout = ReturnType<typeof hallLayout>;

/** Bố cục sảnh rộng `W`, cao `roomH` (điểm thiết kế); `oy` là chân bậc cung thánh. */
export function hallLayout(W: number, roomH: number, cellW = CELL_W, lane = LANE, oy = 0) {
  cellW = Math.min(cellW, (W - 2 * SIDE - AISLE) / COLS);
  roomH = Math.max(roomH, oy + BELOW_STEP);
  const gx = (W - (COLS * cellW + AISLE)) / 2;
  const rowOf = (i: number) => Math.floor(i / COLS);
  const cellX = (idx: number) => gx + (idx % COLS) * cellW + (idx % COLS >= COLS / 2 ? AISLE : 0);
  const rowY = (r: number) => oy + FRONT + r * (CELL_H + lane);
  const ax = gx + (COLS / 2) * cellW + AISLE / 2;
  /** Chỗ ngồi: chân người ngồi (mặt ghế); tựa lưng che từ trên chỗ này 15 tới dưới 3, bục quỳ của hàng sau tới dưới 8. */
  const seatFoot = (idx: number): Pt => ({ x: cellX(idx) + cellW / 2, y: rowY(rowOf(idx)) + CELL_H - 8 });
  /** Lối trước mặt hàng r (giữa bục quỳ của hàng trên và mặt ghế hàng r); hàng đầu: trước bậc cung thánh. */
  const laneY = (r: number) => rowY(r) - lane + 4;
  const door: Pt = { x: ax, y: roomH - 4 };
  /** Hai bình nước thánh hai bên lối vào; người vào đứng cạnh bình bên phải, đưa tay phải chấm nước thánh. */
  const fonts = [{ x: ax - 32, y: roomH - 16 }, { x: ax + 32, y: roomH - 16 }];
  const holy: Pt = { x: ax + 10, y: roomH - 20 };
  /** Chỗ cúi mình ở lối giữa, ngay đầu hàng r (quay lên bàn thờ). */
  const bowAt = (r: number): Pt => ({ x: ax, y: laneY(r) });
  const side = (idx: number) => (idx % COLS < COLS / 2 ? -1 : 1);

  /** Từ lối giữa (đầu hàng) vào chỗ: rẽ vào lối trước mặt hàng ghế, đi ngang, bước chéo xuống chỗ. */
  function intoSeat(idx: number): Pt[] {
    const r = rowOf(idx), t = seatFoot(idx), y = laneY(r), sx = Math.sign(t.x - ax);
    return [bowAt(r), { x: t.x - sx * DIAG, y }, t];
  }
  /** Từ chỗ ra lối giữa (đầu hàng). */
  function outOfSeat(idx: number): Pt[] {
    return intoSeat(idx).reverse();
  }
  /** Trong cùng một nửa hàng: đi theo lối trước mặt hàng ghế, không ra lối giữa. */
  function alongRow(from: number, to: number): Pt[] | null {
    if (rowOf(from) !== rowOf(to) || side(from) !== side(to)) return null;
    const f = seatFoot(from), t = seatFoot(to), y = laneY(rowOf(from)), sx = Math.sign(t.x - f.x);
    if (Math.abs(t.x - f.x) < 2 * DIAG + 4) return [f, { x: (f.x + t.x) / 2, y }, t];
    return [f, { x: f.x + sx * DIAG, y }, { x: t.x - sx * DIAG, y }, t];
  }

  // Chiều sâu: hàng r (người ngồi, tựa lưng) có z = 2r + 1; mặt ghế hàng r có z = 2r.
  // Người đi có z = 2 x (số hàng mà chân đã xuống quá mép dưới bục quỳ): đứng ở chỗ hàng r thì z = 2r, tựa lưng hàng r che chân.
  const footLine = (r: number) => rowY(r) + CELL_H + 1;
  const zFor = (y: number) => {
    let n = 0;
    for (let r = 0; r < ROWS; r++) if (footLine(r) <= y + 0.5) n = r + 1;
    return 2 * n;
  };
  /** Các mốc đổi z khi đi theo `pts`. `timeAt(s)`: thời điểm đã đi được quãng s. */
  const zSteps = (pts: Pt[], timeAt: (s: number) => number) => {
    const out: { t: number; z: number }[] = [];
    let s0 = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len > 1e-6)
        for (let r = 0; r < ROWS; r++) {
          const Y = footLine(r) - 0.5;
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

  return { W, roomH, oy, cellW, lane, gx, cellX, rowY, rowOf, ax, seatFoot, laneY, door, fonts, holy, bowAt, side, intoSeat, outOfSeat, alongRow, zFor, zSteps };
}
