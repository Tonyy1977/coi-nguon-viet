import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

/** Quầng sáng nhấp nhô nhẹ (halo sau lưng Phật, đèn lồng, đèn hoa sen). */
export function Glow({ x, y, r, color, min = 0.15, max = 0.45, ms = 2600, phase = 0 }: { x: number; y: number; r: number; color: string; min?: number; max?: number; ms?: number; phase?: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(t, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(t, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const id = setTimeout(() => loop.start(), phase);
    return () => { clearTimeout(id); loop.stop(); };
  }, [ms, phase, t]);
  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: r, backgroundColor: color,
      opacity: t.interpolate({ inputRange: [0, 1], outputRange: [min, max] }),
      transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }],
    }} />
  );
}
