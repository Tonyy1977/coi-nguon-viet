import { ReactNode, useRef } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBanPhimChe } from '@/components/banPhim';
import { LE_BAN_PHIM } from '@/lib/banPhim';
import { light } from '@/lib/theme';

export function Screen({
  children,
  bg = light.bg,
  pad = 16,
  style,
  avoidKeyboard = true,
  tab = false,
}: {
  children: ReactNode;
  bg?: string;
  pad?: number;
  style?: StyleProp<ViewStyle>;
  /**
   * Né bàn phím ảo: đáy màn (cả nút Lưu) nằm ngay trên bàn phím. true (mặc định): mọi nơi. 'scroll': màn có ScrollView tự né
   * trên iOS (automaticallyAdjustKeyboardInsets), nên chỉ né trên Android và web. false: không né (màn không có ô gõ).
   */
  avoidKeyboard?: boolean | 'scroll';
  /** Màn nằm trong tab: thanh tab đã chừa mép dưới máy, không cần chừa thêm. */
  tab?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const khung = useRef<ViewInstance>(null);
  const ne = avoidKeyboard === true || (avoidKeyboard === 'scroll' && Platform.OS !== 'ios');
  const che = useBanPhimChe(khung, ne);
  return (
    <View
      ref={khung}
      style={[
        { flex: 1, backgroundColor: bg, paddingTop: insets.top + 8, paddingHorizontal: pad, paddingBottom: tab ? 0 : insets.bottom + 12 },
        style,
        // bàn phím mở: thay lề dưới (chỗ thanh home, đã nằm sau bàn phím) bằng phần bị che, chừa thêm chút cho khỏi sát
        che > 0 && { paddingBottom: che + LE_BAN_PHIM },
      ]}
    >
      {children}
    </View>
  );
}

export function H1({ children, color = light.ink }: { children: ReactNode; color?: string }) {
  return <Text style={[s.h1, { color }]}>{children}</Text>;
}

export function Body({
  children,
  color = light.soft,
  style,
}: {
  children: ReactNode;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  return <Text style={[s.body, { color }, style]}>{children}</Text>;
}

export function Label({ children, color = light.soft }: { children: ReactNode; color?: string }) {
  return <Text style={[s.label, { color }]}>{children}</Text>;
}

export function Btn({
  title,
  onPress,
  disabled,
  variant = 'solid',
  bg = light.accent,
  fg = light.onAccent,
  style,
}: {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  variant?: 'solid' | 'outline' | 'ghost';
  bg?: string;
  fg?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const base: ViewStyle =
    variant === 'solid'
      ? { backgroundColor: disabled ? light.disabledBg : bg }
      : variant === 'outline'
        ? { borderWidth: 1, borderColor: bg }
        : {};
  const color = disabled ? light.disabledText : variant === 'solid' ? fg : variant === 'outline' ? bg : light.soft;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, base, pressed && !disabled && { opacity: 0.85 }, style]}
    >
      <Text style={[s.btnText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

const s = StyleSheet.create({
  h1: { fontFamily: 'serif', fontSize: 26, fontWeight: '600', lineHeight: 33 },
  body: { fontSize: 14, lineHeight: 21 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.5 },
  btn: { minHeight: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontSize: 16, fontWeight: '600' },
  card: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: light.card,
    borderWidth: 1,
    borderColor: light.hairline,
  },
});
