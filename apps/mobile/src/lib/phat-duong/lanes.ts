import { COLS } from '../presence';
import { DIAG, type HallLayout } from './layout';
import type { Pt } from './plan';

/**
 * Đường đi theo luật phân luồng (toạ độ chân người, điểm thiết kế).
 *
 * Lối giữa (trên thảm) có 3 làn: làn giữa chỉ đi lên (từ cửa vào, lên thảm lạy); hai làn bên chỉ đi xuống (ra cửa, hoặc
 * lạy xong xuống về chỗ), mỗi làn sát khối nệm bên đó. Lối giữa hai dãy nệm có 2 làn: vào chỗ thì đi làn sát lưng dãy
 * (từ trên xuống gặp làn này trước), rời chỗ thì đi làn giữa hai dãy (ra cửa gần hơn). Bước lên / xuống nệm luôn ở phía
 * lối giữa của chỗ ngồi.
 */
export function lanes(L: HallLayout) {
  const rowOf = (i: number) => Math.floor(i / COLS);
  const top = L.queue.y; // ngang mép dưới thảm lạy: chỗ rẽ từ làn giữa sang làn bên
  const clean = (pts: Pt[]) => pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 0.5);
  /** Bước chéo lên nệm / xuống khỏi nệm: điểm trên làn, phía lối giữa của chỗ ngồi. */
  const stepOff = (idx: number, y: number): Pt => ({ x: L.seatFoot(idx).x - L.sideOf(idx) * DIAG, y });

  /** Từ ngoài cửa (dưới mép sảnh) đi lên làn giữa tới chỗ chờ dưới thảm lạy. */
  const doorToQueue = (): Pt[] => [L.outside(L.ax), L.queue];
  /** Từ chỗ chờ lên chỗ lạy j (-2..2). */
  const queueToSpot = (j: number): Pt[] => clean([L.queue, L.spot(j)]);
  /** Từ ngoài cửa thẳng lên chỗ lạy j (không phải chờ). */
  const doorToSpot = (j: number): Pt[] => clean([...doorToQueue(), L.spot(j)]);
  /** Lạy xong ở chỗ j: sang làn bên của khối nệm, đi xuống tới dãy của mình, đi làn sát lưng dãy rồi bước chéo lên nệm. */
  const spotToSeat = (j: number, idx: number): Pt[] => {
    const s = L.sideOf(idx), r = rowOf(idx), lx = L.laneX(s), y = L.yIn(r);
    return clean([L.spot(j), { x: lx, y: top }, { x: lx, y }, stepOff(idx, y), L.seatFoot(idx)]);
  };
  /** Lạy xong ở chỗ j mà không có chỗ ngồi: xuống làn bên `side` rồi ra khỏi cửa. */
  const spotToDoor = (j: number, side: -1 | 1): Pt[] => {
    const lx = L.laneX(side);
    return clean([L.spot(j), { x: lx, y: top }, L.outside(lx)]);
  };
  /** Rời chỗ: bước chéo xuống làn giữa hai dãy, ra làn bên của khối mình, đi xuống rồi ra khỏi cửa. */
  const seatToDoor = (idx: number): Pt[] => {
    const s = L.sideOf(idx), r = rowOf(idx), lx = L.laneX(s), y = L.yOut(r);
    return clean([L.seatFoot(idx), stepOff(idx, y), { x: lx, y }, L.outside(lx)]);
  };
  /** Đang ngồi mà lên lạy: bước xuống làn giữa hai dãy, băng qua làn bên sang làn giữa, đi lên tới chỗ chờ. */
  const seatToQueue = (idx: number): Pt[] => {
    const r = rowOf(idx), y = L.yOut(r);
    return clean([L.seatFoot(idx), stepOff(idx, y), { x: L.laneX(L.sideOf(idx)), y }, { x: L.ax, y }, L.queue]);
  };
  return { doorToQueue, queueToSpot, doorToSpot, spotToSeat, spotToDoor, seatToDoor, seatToQueue };
}
