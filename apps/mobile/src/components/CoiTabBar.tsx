import { StatusBar } from '@/components/StatusBar';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/Icon';
import { DARK_TABS, TABS, TAB_BAR, tabBarBottomPad, tabLabelSize } from '@/lib/tabs';
import { coi, dark, light } from '@/lib/theme';
import { useFontScale } from '@/lib/useFontScale';

/**
 * Thanh tab nổi: thẻ kem bo tròn có bóng, tab đang chọn là ô vàng nhạt.
 * Nằm dưới nội dung (không đè lên), mép dưới chừa vùng thanh home của máy.
 * Chữ theo cỡ chữ của máy nhưng tối đa 1,15 lần, để 5 nhãn không dính vào nhau.
 */
export function CoiTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const focusedName = state.routes[state.index]?.name ?? '';
  const onDark = DARK_TABS.has(focusedName);
  const { width } = useWindowDimensions();
  const labelSize = tabLabelSize(width, useFontScale());
  return (
    <View
      style={{
        backgroundColor: onDark ? dark.bg : light.bg,
        paddingHorizontal: TAB_BAR.padSide,
        paddingTop: TAB_BAR.padTop,
        paddingBottom: tabBarBottomPad(insets.bottom),
      }}
    >
      <StatusBar style={onDark ? 'light' : 'dark'} />
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: 'row',
          padding: TAB_BAR.pad,
          borderRadius: 20,
          backgroundColor: coi.card,
          borderWidth: TAB_BAR.border,
          borderColor: coi.rim,
          shadowColor: coi.shadow,
          shadowOpacity: onDark ? 0.4 : 0.14,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
          elevation: 6,
        }}
      >
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = index === state.index;
          const label = (descriptors[route.key]?.options.title as string | undefined) ?? meta.label;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [
                {
                  flex: 1,
                  height: TAB_BAR.itemH,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 17,
                  paddingHorizontal: 1,
                },
                focused && {
                  backgroundColor: coi.pill,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.95)',
                  shadowColor: coi.shadow,
                  shadowOpacity: 0.12,
                  shadowRadius: 4,
                  shadowOffset: { width: 0, height: 2 },
                },
                pressed && !focused && { opacity: 0.6 },
              ]}
            >
              <Icon name={focused && meta.iconOn ? meta.iconOn : meta.icon} size={26} color={focused ? coi.orange : coi.rust} />
              <Text
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{ fontSize: labelSize, lineHeight: Math.round(labelSize * 1.25), marginTop: 2, color: coi.tabText, fontWeight: focused ? '600' : '400' }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
