import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { SoftGlow } from './SoftGlow';
import { HuongState, thanNenConLai } from '@/lib/huong';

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

/** Một cây nến trên màn hình (pt): hộp ảnh nến nguyên cây, phần đầu (vành + tim) và chân lửa tính từ đỉnh ảnh nến. */
export interface NenTrenManHinh {
  img: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cap: number;
  wick: number;
}

/**
 * Nến trên bàn thờ (Công giáo): app tự vẽ cây nến như nén hương, ảnh nền chỉ có chân nến. Bấm "Thắp nến" (hoặc chạm vào nến)
 * thì có ngọn lửa trên tim; nến cháy ngắn dần: thân cắt bớt từ trên xuống, phần đầu có tim tụt xuống theo, ngọn lửa đi theo tim.
 * Cháy hết thì tắt, còn mẩu nến; thắp lại là cây nến mới.
 */
export function Candles({
  nen,
  h,
  state,
  live,
  onPress,
}: {
  nen: NenTrenManHinh[];
  /** chiều cao ngọn lửa (pt) */
  h: number;
  state: HuongState;
  live: boolean;
  onPress: () => void;
}) {
  const lit = state.phase === 'burning';
  const conLai = thanNenConLai(state);
  const ds = nen.map((n) => {
    const hv = n.cap + (n.h - n.cap) * conLai; // chiều cao nến đang thấy
    return { ...n, hv, top: n.y + n.h - hv };
  });
  return (
    <>
      {ds.map((n, i) => (
        <View key={`nen${i}`} pointerEvents="none" style={{ position: 'absolute', left: n.x, top: n.top, width: n.w, height: n.hv }}>
          {/* thân: đoạn dưới cùng của ảnh nến (ống đều), chồng nửa điểm lên phần đầu cho khỏi hở */}
          <View style={{ position: 'absolute', left: 0, top: n.cap - 0.5, width: n.w, height: n.hv - n.cap + 0.5, overflow: 'hidden' }}>
            <Image source={n.img} style={{ position: 'absolute', left: 0, top: n.hv - n.cap + 0.5 - n.h, width: n.w, height: n.h }} />
          </View>
          {/* phần đầu: vành nến và tim */}
          <View style={{ position: 'absolute', left: 0, top: 0, width: n.w, height: n.cap, overflow: 'hidden' }}>
            <Image source={n.img} style={{ position: 'absolute', left: 0, top: 0, width: n.w, height: n.h }} />
          </View>
        </View>
      ))}
      {lit && ds.map((n, i) => <Flame key={i} x={n.x + n.w / 2} y={n.top + n.wick} h={h} live={live} delay={i * 170} />)}
      {ds.map((n, i) => (
        <Pressable
          key={`tap${i}`}
          accessibilityRole="button"
          accessibilityLabel="Thắp nến"
          onPress={onPress}
          style={{ position: 'absolute', left: n.x + n.w / 2 - Math.max(n.w, h * 1.2) / 2, top: n.top - h * 1.1, width: Math.max(n.w, h * 1.2), height: n.hv + h * 1.1 }}
        >
          <View />
        </Pressable>
      ))}
    </>
  );
}
