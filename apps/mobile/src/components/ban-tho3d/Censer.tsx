import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { HuongState, stickLengths } from '@/lib/huong';

const N = 22; // số hạt khói trên mỗi làn
/**
 * Vòng lặp chỉ gồm một Animated.timing: trên web không được bật useNativeDriver. React Native Web không có bộ chạy native nhưng
 * Animated.loop vẫn hỏi theo cấu hình (useNativeDriver: true) nên giao cho "vòng lặp native", bản JS chạy đúng một vòng rồi
 * dừng: khói đứng hình sau chừng 5 đến 12 giây (Khoa báo 30/11/2026). Vòng lặp Animated.sequence không bị.
 */
const LOOP_NATIVE = Platform.OS !== 'web';
const STEPS = 20;
const PERIOD = 5200;

/**
 * Một làn khói dài uốn lượn: nhiều hạt mờ bay lên nối đuôi nhau, lệch pha, biên độ đung đưa tăng dần
 * theo độ cao rồi tan. Mọi hạt dùng chung một giá trị animation (native driver).
 */
/** Đầu hương: than hồng sáng đều, vài giây mới lóe lên một lần (mỗi cây một nhịp). */
function Ember({ k, period, delay }: { k: number; period: number; delay: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(period),
      Animated.timing(t, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(t, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    const id = setTimeout(() => loop.start(), delay);
    return () => { clearTimeout(id); loop.stop(); };
  }, [t, period, delay]);
  const op = t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });
  const halo = t.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.7] });
  const sc = t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] });
  return (
    <>
      <Animated.View style={{ position: 'absolute', top: -3.5 * k, left: -3.5 * k, width: 10 * k, height: 10 * k, borderRadius: 5 * k, backgroundColor: '#FF8A2B', opacity: halo, transform: [{ scale: sc }] }} />
      <View style={{ position: 'absolute', top: -1.5 * k, left: -0.5 * k, width: 4 * k, height: 4 * k, borderRadius: 2 * k, backgroundColor: '#FFD27A', opacity: 0.95 }} />
      <Animated.View style={{ position: 'absolute', top: -1.5 * k, left: -0.5 * k, width: 4 * k, height: 4 * k, borderRadius: 2 * k, backgroundColor: '#FFF3C4', opacity: op, transform: [{ scale: sc }] }} />
    </>
  );
}

function Wisp({ x, y, h, k, color, alpha, phase }: { x: number; y: number; h: number; k: number; color: string; alpha: number; phase: number }) {
  const t = useRef(new Animated.Value(0)).current; // chu kỳ bay lên của hạt
  const w = useRef(new Animated.Value(0)).current; // sóng đung đưa chạy dọc theo cột khói (chậm hơn)
  useEffect(() => {
    t.setValue(0);
    w.setValue(0);
    const l1 = Animated.loop(Animated.timing(t, { toValue: 1, duration: PERIOD, easing: Easing.linear, useNativeDriver: LOOP_NATIVE }));
    const l2 = Animated.loop(Animated.timing(w, { toValue: 1, duration: 9000 + phase * 4000, easing: Easing.linear, useNativeDriver: LOOP_NATIVE }));
    l1.start();
    l2.start();
    return () => { l1.stop(); l2.stop(); };
  }, [t, w, phase]);
  const parts = useMemo(() => {
    const A = h * 0.2;
    const QN = 80;
    const waveTab = (maxQ: number, f: (q: number) => number) => {
      const pts = Array.from({ length: QN + 1 }, (_, i) => (i / QN) * maxQ);
      return { inputRange: pts, outputRange: pts.map(f) };
    };
    // sóng 1: theo độ cao 1.5 chu kỳ, trôi theo thời gian 2 chu kỳ. sóng 2: 3 và -1 chu kỳ (ngược chiều) cho tự nhiên
    const sin1 = waveTab(3.5, (q) => Math.sin(2 * Math.PI * (q + phase)));
    const sin2 = waveTab(4, (q) => 0.4 * Math.sin(2 * Math.PI * (q + phase * 2.3)));
    const amp = { inputRange: [0, 1], outputRange: [0.5, 1.15] };
    return Array.from({ length: N }, (_, n) => {
      const o = n / N;
      const p = t.interpolate({ inputRange: [0, Math.max(0.0001, 1 - o), Math.min(1, 1 - o + 0.0001), 1], outputRange: [o, 1, 0, o] });
      const qa = Animated.add(Animated.multiply(p, 1.5), Animated.multiply(w, 2));
      const qb = Animated.add(Animated.multiply(p, 3), Animated.multiply(Animated.subtract(1, w), 1));
      const ap = p.interpolate(amp);
      const tx = Animated.multiply(Animated.add(qa.interpolate(sin1), qb.interpolate(sin2)), Animated.multiply(ap, A));
      return {
        key: n,
        tx,
        ty: p.interpolate({ inputRange: [0, 1], outputRange: [0, -h] }),
        sc: p.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.7] }),
        op: p.interpolate({ inputRange: [0, 0.12, 0.55, 1], outputRange: [0, alpha, alpha * 0.6, 0] }),
      };
    });
  }, [t, w, h, alpha, phase]);
  const wd = 3.2 * k, ht = 7 * k; // hạt dài mảnh, nối thành sợi khói
  return (
    <>
      {parts.map((q) => (
        <Animated.View
          key={q.key}
          pointerEvents="none"
          style={{ position: 'absolute', left: x - wd / 2, top: y - ht / 2, width: wd, height: ht, borderRadius: wd / 2, backgroundColor: color, opacity: q.op, transform: [{ translateX: q.tx }, { translateY: q.ty }, { scale: q.sc }] }}
        />
      ))}
    </>
  );
}

/** Ba nén hương vẽ bằng code đặt giữa miệng lư. (cx, cy) là gốc nén, theo pixel. Không có onPress thì chỉ để xem (Phật đường thắp bằng nút). */
export function Censer({ state, cx, cy, len, spread, k, onPress, smokeColor = '#EFE6D6', smokeAlpha = 0.28, smokeH, smokeK, live = true }: { state: HuongState; cx: number; cy: number; len: number; spread: number; k: number; onPress?: () => void; smokeColor?: string; smokeAlpha?: number; smokeH?: number; /** cỡ hạt khói, mặc định theo k (nén mảnh mà khói vẫn liền thành dải) */ smokeK?: number; live?: boolean }) {
  const lengths = state.phase === 'ash' ? [0, 0, 0] : stickLengths(state.left);
  const burning = state.phase === 'burning';
  const xs = [-spread, 0, spread];
  const tilt = ['-1.5deg', '0deg', '1.5deg'];
  const sh = smokeH ?? 70 * k;
  return (
    <>
      {lengths.map((l, i) => {
        const h = l * len;
        return (
          <View key={i} pointerEvents="none" style={{ position: 'absolute', left: cx + xs[i] - 1.5 * k, top: cy - h, width: 3 * k, height: h, backgroundColor: '#C8261E', borderTopLeftRadius: 2, borderTopRightRadius: 2, transform: [{ rotate: tilt[i] }] }}>
            {burning && live && l > 0.01 && <Ember k={k} period={[3100, 4300, 5200][i]} delay={i * 1300} />}
          </View>
        );
      })}
      {burning && live && lengths.map((l, i) => (l > 0.01 ? <Wisp key={i} x={cx + xs[i]} y={cy - l * len - 4 * k} h={sh} k={smokeK ?? k} color={smokeColor} alpha={smokeAlpha} phase={i * 0.37} /> : null))}
      {onPress && <Pressable accessibilityRole="button" accessibilityLabel="Thắp hương" onPress={onPress} style={{ position: 'absolute', left: cx - 45 * k, top: cy - len - 10 * k, width: 90 * k, height: len + 40 * k }} />}
    </>
  );
}
