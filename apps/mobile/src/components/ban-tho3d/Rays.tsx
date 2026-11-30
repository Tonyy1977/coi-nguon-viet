import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View, Platform } from 'react-native';

/** Tia sáng tỏa quanh một điểm. spin > 0: cả chùm quay chậm. Hai nhóm tia (chẵn/lẻ) nhấp nháy lệch pha. */
export function Rays({ cx, cy, r0, r1, n = 12, color, alpha = 0.5, width = 2, spinMs = 0, pulseMs = 1400, phase = 0, from = 0, to = 360, varied = false }: {
  cx: number; cy: number; r0: number; r1: number; n?: number; color: string; alpha?: number; width?: number; spinMs?: number; pulseMs?: number; phase?: number; from?: number; to?: number; varied?: boolean;
}) {
  const spin = useRef(new Animated.Value(0)).current;
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loops: Animated.CompositeAnimation[] = [];
    if (spinMs > 0) {
      // web: useNativeDriver tắt, không thì Animated.loop chỉ quay một vòng rồi dừng (xem LOOP_NATIVE trong Censer.tsx)
      const l = Animated.loop(Animated.timing(spin, { toValue: 1, duration: spinMs, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }));
      l.start();
      loops.push(l);
    }
    const l2 = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: pulseMs, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: pulseMs, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const id = setTimeout(() => l2.start(), phase);
    return () => { clearTimeout(id); loops.forEach((l) => l.stop()); l2.stop(); };
  }, [spinMs, pulseMs, phase, spin, a]);
  const rays = useMemo(() => Array.from({ length: n }, (_, i) => {
    const ang = n === 1 ? from : from + ((to - from) * i) / (to - from >= 360 ? n : n - 1);
    const long = i % 2 === 0;
    const pat = [1, 0.55, 0.82, 0.4, 0.95, 0.65, 0.48, 0.88, 0.6, 0.75];
    return { i, ang, len: (r1 - r0) * (varied ? pat[i % pat.length] : long ? 1 : 0.62), long };
  }), [n, from, to, r0, r1, varied]);
  const op1 = a.interpolate({ inputRange: [0, 1], outputRange: [alpha, alpha * 0.35] });
  const op2 = a.interpolate({ inputRange: [0, 1], outputRange: [alpha * 0.35, alpha] });
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: cx, top: cy, width: 0, height: 0, transform: [{ rotate: rot }] }}>
      {rays.map((r) => (
        <Animated.View key={r.i} style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, opacity: r.long ? op1 : op2, transform: [{ rotate: `${r.ang}deg` }] }}>
          <View style={{ position: 'absolute', left: -width / 2, top: -(r0 + r.len), width, height: r.len, borderRadius: width, backgroundColor: color }} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

