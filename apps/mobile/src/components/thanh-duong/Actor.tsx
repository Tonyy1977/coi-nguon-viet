/**
 * Người đi trong Thánh đường online (chuyển từ bản thử Thanhduong3D): như Actor của Phật đường, thêm `bend` (cúi mình tạm khi
 * chưa có clip) và các clip nhà thờ (cui, quyVao, quyNgoi, ngoiDung, nuocThanh) khi có. Không gắn khung lạy / bái của Phật đường.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { AX, AY, Anim, AnimName, CH, CHARS, CW, CharKey, STAND_H } from '@/lib/thanh-duong/anims';
import { HALL_IMG } from './art';

/** Chiều cao người ngồi (cỡ chuẩn) tính bằng điểm thiết kế. */
export const FIG_H = 78;
/** Cỡ vẽ người ngồi. */
export const S = FIG_H / STAND_H;
/** Người đang di chuyển to gấp 1.2 so với người ngồi. */
export const MOVE_K = 1.2;
/** Cỡ vẽ người đang đi; khi ngồi thì thu lại còn 1/MOVE_K. */
export const SB = S * MOVE_K;
export const SEATED_G = 1 / MOVE_K;
const FADE_MS = 160; // hòa mờ giữa hai hoạt ảnh
const TURN_FADE_MS = 300; // hòa mờ lâu hơn khi đổi hướng mà không có đoạn rẽ
const GROW_MS = 280; // co/giãn dần giữa hai cỡ
const FADE_STEP = 40; // ms mỗi bước mờ dần

// ---- Một hoạt ảnh = dãy khung xếp chồng, chỉ hiện một khung (đã nạp sẵn nên không nháy) ----
export type Play = {
  name: AnimName;
  mode: 'loop' | 'once' | 'rev' | 'still';
  from?: number; to?: number; // once/rev: khoảng khung; still: khung đứng yên
  start?: number; // loop: bắt đầu từ khung này
  reps?: number; // loop: dừng sau ngần này vòng
  dur?: number; // ms mỗi khung (mặc định theo hoạt ảnh)
  g?: number; // cỡ đích: 1 = cỡ người đang đi, SEATED_G = cỡ người ngồi
  g0?: number; // cỡ lúc bắt đầu khi chưa có khung trước (vd. đứng dậy từ chỗ ngồi)
  gMs?: number; // thời gian đổi cỡ
  k: number;
};
type Shot = { name: AnimName; i: number };
let lastShot: Shot | null = null; // khung đang hiện gần nhất (để hòa mờ sang hoạt ảnh kế)
/** Bắt đầu một lượt đi mới: không hòa mờ từ khung của lượt trước. */
export const resetShot = () => { lastShot = null; };
const ALL: AnimName[] = ['walkUp', 'walkDown', 'walkLeft', 'walkRight', 'turnSit', 'turnUR', 'turnUL', 'turnDR', 'turnDL', 'turnRU', 'turnLU', 'turnRD', 'turnLD', 'cui', 'quyVao', 'quyNgoi', 'ngoiDung', 'nuocThanh'];

function rangeOf(play: Play, a: Anim) {
  const n = a.frames.length;
  const lo = play.mode === 'loop' ? a.loop[0] : Math.min(play.from ?? 0, play.to ?? n - 1);
  const hi = play.mode === 'loop' ? a.loop[1] - 1 : Math.max(play.from ?? 0, play.to ?? n - 1);
  const start = play.mode === 'rev' ? (play.from ?? n - 1) : play.mode === 'still' ? (play.from ?? 0) : play.mode === 'loop' && play.start !== undefined ? Math.min(hi, Math.max(lo, play.start)) : lo;
  return { lo, hi, start };
}
/** Khung ở bước thứ s của một play; null = đã chạy xong. */
function frameAt(play: Play, r: { lo: number; hi: number; start: number }, s: number): number | null {
  if (play.mode === 'still') return r.start;
  if (play.mode === 'once') return r.start + s > r.hi ? null : r.start + s;
  if (play.mode === 'rev') return r.start - s < r.lo ? null : r.start - s;
  const m = r.hi - r.lo + 1, pos = r.start - r.lo + s;
  if (play.reps && Math.floor(pos / m) >= play.reps) return null;
  return r.lo + (pos % m);
}

// Một lớp = toàn bộ khung của một hoạt ảnh, luôn được gắn sẵn (chỉ đổi độ mờ) nên đổi clip không phải nạp ảnh.
// Bóng mờ của khung cũ cũng là một khung đã gắn sẵn. Độ mờ là số thường do React đặt từng bước
// (không dùng Animated cho từng khung: gắn/gỡ Animated liên tục làm bóng mờ bị kẹt, ra hai người chồng nhau).
const Frame = memo(function Frame({ src, op, z }: { src: number; op: number; z: number }) {
  return <Image source={src} fadeDuration={0} style={{ position: 'absolute', left: 0, top: 0, width: CW * SB, height: CH * SB, zIndex: z, opacity: op }} />;
});
const Layer = memo(function Layer({ frames, active, ghost, ghostOp, z }: { frames: number[]; active: number; ghost: number; ghostOp: number; z: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -AX * SB, top: -AY * SB, width: CW * SB, height: CH * SB, zIndex: z }}>
      {frames.map((f, j) => (
        <Frame key={j} src={f} op={j === ghost ? ghostOp : j === active ? 1 : 0} z={j === ghost ? 2 : j === active ? 1 : 0} />
      ))}
    </View>
  );
});

/** Người đang đi / cúi mình / quỳ / ngồi. Gốc toạ độ (0, 0) là chỗ chân đứng.
 *  `bend`: co dọc quanh chân (cúi mình tạm khi chưa có clip cúi mình). */
export function Actor({ char, play, onDone, bend }: { char: CharKey; play: Play; onDone: () => void; bend?: Animated.Value }) {
  const set = CHARS[char];
  const names = ALL.filter((n) => set[n]);
  const a = set[play.name] as Anim;
  const r = rangeOf(play, a);
  // khung hiện tại tính ngay khi vẽ (không đợi effect) nên lần vẽ đầu của hoạt ảnh mới đã đúng khung
  const [st, setSt] = useState({ k: play.k, s: 0 });
  const step = st.k === play.k ? st.s : 0;
  const fi = frameAt(play, r, step);
  const idx = fi ?? (play.mode === 'rev' ? r.lo : r.hi);
  const grow = useRef(new Animated.Value(play.g0 ?? play.g ?? 1)).current;
  // bóng chân chỉ khi đang đi hoặc rẽ; đứng lên, ngồi xuống, lạy thì đã có nệm nên bóng mờ đi
  const walking = play.name.startsWith('walk') || (play.name.startsWith('turn') && play.name !== 'turnSit');
  const shade = useRef(new Animated.Value(walking ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(shade, { toValue: walking ? 1 : 0, duration: 220, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
  }, [walking, shade]);
  const gh = useRef<{ k: number; shot: Shot | null }>({ k: play.k, shot: null });
  if (gh.current.k !== play.k) {
    // hoạt ảnh mới: lấy khung vừa hiện làm bóng mờ; chưa có khung trước thì đặt cỡ ngay từ lần vẽ đầu
    const prev = lastShot;
    gh.current = { k: play.k, shot: prev };
    if (!prev) { grow.stopAnimation(); grow.setValue(play.g0 ?? play.g ?? 1); }
  }
  lastShot = { name: play.name, i: idx };
  const gs = gh.current.shot;
  const bare = !!gs && gs.name !== play.name && gs.name.startsWith('walk') && play.name.startsWith('walk');
  const fadeSteps = Math.max(1, Math.round((bare ? TURN_FADE_MS : FADE_MS) / FADE_STEP));
  const [ft, setFt] = useState({ k: play.k, t: 0 });
  const ftT = ft.k === play.k ? ft.t : 0;
  const ghostOp = gs ? Math.pow(Math.max(0, 1 - ftT / fadeSteps), 2) : 0;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timers: ReturnType<typeof setInterval>[] = [];
    if (gh.current.shot) {
      let t = 0;
      const ti = setInterval(() => { t += 1; setFt({ k: play.k, t }); if (t >= fadeSteps) clearInterval(ti); }, FADE_STEP);
      timers.push(ti);
    }
    if (gh.current.shot || play.g0 !== undefined) Animated.timing(grow, { toValue: play.g ?? 1, duration: play.gMs ?? GROW_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    if (play.mode !== 'still') {
      let s = 0;
      const t = setInterval(() => {
        s += 1;
        if (frameAt(play, r, s) === null) { clearInterval(t); done.current(); return; }
        setSt({ k: play.k, s });
      }, play.dur ?? a.dur);
      timers.push(t);
    }
    return () => timers.forEach(clearInterval);
  }, [play.k]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // lớp ngoài: chiều cao riêng của nhân vật (set.scale); lớp trong: to khi đi, nhỏ lại khi ngồi. Cả hai co giãn quanh chỗ chân.
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ scale: set.scale }] }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ scale: grow }, ...(bend ? [{ scaleY: bend }] : [])] }}>
        <Animated.Image source={HALL_IMG.shadow} fadeDuration={0} style={{ position: 'absolute', left: -17, top: -9, width: 34, height: 18, opacity: shade }} />
        {names.map((n) => {
          const g = gs && ghostOp > 0 && gs.name === n && !(play.name === n && gs.i === idx) ? gs.i : -1;
          return <Layer key={n} frames={(set[n] as Anim).frames} active={play.name === n ? idx : -1} ghost={g} ghostOp={g >= 0 ? ghostOp : 0} z={g >= 0 ? 2 : play.name === n ? 1 : 0} />;
        })}
      </Animated.View>
    </View>
  );
}

/** Khung người ngồi (sau lưng) theo màu áo: look 0 = áo gốc (như Phật đường). */
export const seatedImg = (char: CharKey, look: number) => {
  const c = CHARS[char];
  return c.looks[look] ?? c.turnSit.frames[c.turnSit.frames.length - 1];
};
export const scaleOf = (char: CharKey) => CHARS[char].scale;
