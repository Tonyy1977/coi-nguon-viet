import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { SoftGlow } from './SoftGlow';
import { HuongState } from '@/lib/huong';

/** Một ngọn lửa: hình giọt nước, lõi trắng vàng, viền cam, chập chờn nhẹ (native driver). */
function Flame({ x, y, h, live, delay }: { x: number; y: number; h: number; live: boolean; delay: number }) {
  const t = useRef(new Animated.Value(0)).current;
  const s = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!live) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: -1, duration: 330, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0.4, duration: 210, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: 280, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(s, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(s, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const id = setTimeout(() => {
      a.start();
      b.start();
    }, delay);
    return () => {
      clearTimeout(id);
      a.stop();
      b.stop();
    };
  }, [live, t, s, delay]);
  const w = h * 0.46;
  const rot = t.interpolate({ inputRange: [-1, 1], outputRange: ['-4deg', '4deg'] });
  const sy = s.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] });
  const sx = s.interpolate({ inputRange: [0, 1], outputRange: [1.03, 0.97] });
  return (
    <>
      <SoftGlow x={x} y={y - h * 0.4} r={h * 1.5} live={live} delay={delay} ms={700} />
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: x - w / 2,
          top: y - h,
          width: w,
          height: h,
          // xoay quanh chân ngọn lửa (tim nến)
          transform: [{ translateY: h / 2 }, { rotate: rot }, { scaleX: sx }, { scaleY: sy }, { translateY: -h / 2 }],
        }}
      >
        <Svg width={w} height={h} viewBox="0 0 46 100">
          <Defs>
            <RadialGradient id="out" cx="50%" cy="70%" rx="55%" ry="60%">
              <Stop offset="0" stopColor="#FFF6C8" stopOpacity="1" />
              <Stop offset="0.55" stopColor="#FFB13B" stopOpacity="0.95" />
              <Stop offset="1" stopColor="#E8590C" stopOpacity="0.7" />
            </RadialGradient>
            <RadialGradient id="core" cx="50%" cy="78%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="1" stopColor="#FFE9A0" stopOpacity="0.85" />
            </RadialGradient>
          </Defs>
          <Path d="M23 2 C30 22 44 44 44 66 C44 86 34 98 23 98 C12 98 2 86 2 66 C2 44 16 22 23 2 Z" fill="url(#out)" />
          <Path d="M23 40 C27 52 33 62 33 74 C33 86 28 93 23 93 C18 93 13 86 13 74 C13 62 19 52 23 40 Z" fill="url(#core)" />
          <Path d="M23 80 C26 84 27 88 27 91 C27 95 25 97 23 97 C21 97 19 95 19 91 C19 88 20 84 23 80 Z" fill="#5A8BD8" opacity={0.55} />
        </Svg>
      </Animated.View>
    </>
  );
}

/**
 * Nến trên bàn thờ trên (Công giáo). Ảnh có sẵn hai cây nến chưa thắp; bấm "Thắp nến" (hoặc chạm vào nến)
 * thì app vẽ ngọn lửa trên tim. Cháy trong một thời gian rồi tắt, giống hương.
 */
export function Candles({
  points,
  h,
  state,
  live,
  onPress,
}: {
  points: { x: number; y: number }[];
  /** chiều cao ngọn lửa (pt) */
  h: number;
  state: HuongState;
  live: boolean;
  onPress: () => void;
}) {
  const lit = state.phase === 'burning';
  return (
    <>
      {lit && points.map((p, i) => <Flame key={i} x={p.x} y={p.y} h={h} live={live} delay={i * 170} />)}
      {points.map((p, i) => (
        <Pressable
          key={`tap${i}`}
          accessibilityRole="button"
          accessibilityLabel="Thắp nến"
          onPress={onPress}
          style={{ position: 'absolute', left: p.x - h * 0.6, top: p.y - h * 1.1, width: h * 1.2, height: h * 3.2 }}
        >
          <View />
        </Pressable>
      ))}
    </>
  );
}
