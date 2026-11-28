import { useEffect, useId, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

/**
 * Quầng sáng mềm: tâm sáng, nhạt dần ra mép (không có viền cứng như hình tròn tô màu), sáng tối nhẹ theo nhịp.
 * Dùng cho ngọn nến và đèn lồng đỏ.
 */
export function SoftGlow({
  x,
  y,
  r,
  live,
  color = '#FFD27A',
  edge = '#FF9A2E',
  alpha = 0.55,
  ms = 800,
  delay = 0,
  min = 0.75,
}: {
  x: number;
  y: number;
  r: number;
  live: boolean;
  color?: string;
  edge?: string;
  alpha?: number;
  ms?: number;
  delay?: number;
  /** độ sáng thấp nhất của nhịp (1 = không nhấp nháy) */
  min?: number;
}) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const t = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!live || min >= 1) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 1, duration: ms * 1.25, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const h = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(h);
      loop.stop();
    };
  }, [live, t, ms, delay, min]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, opacity: t.interpolate({ inputRange: [0, 1], outputRange: [min, 1] }) }}
    >
      <Svg width={2 * r} height={2 * r}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={color} stopOpacity={alpha} />
            <Stop offset="0.35" stopColor={edge} stopOpacity={alpha * 0.5} />
            <Stop offset="1" stopColor={edge} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Đèn lồng đỏ (bàn thờ Ngũ tự): quầng đỏ cam rộng bên ngoài, lõi vàng ấm bên trong, chập chờn như có ngọn lửa trong đèn. */
export function LanternGlow({ x, y, r, live, delay = 0 }: { x: number; y: number; r: number; live: boolean; delay?: number }) {
  return (
    <>
      <SoftGlow x={x} y={y} r={r * 2.1} live={live} color="#FF7A45" edge="#FF4D2E" alpha={0.38} ms={1300} delay={delay} min={0.7} />
      <SoftGlow x={x} y={y} r={r * 0.95} live={live} color="#FFF1B8" edge="#FFB347" alpha={0.5} ms={520} delay={delay + 120} min={0.65} />
    </>
  );
}
