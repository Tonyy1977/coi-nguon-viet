import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, H1, Screen } from '@/components/ui';
import { light } from '@/lib/theme';

/** Khung các màn mở từ tab Lịch âm (Đổi ngày, Giờ đẹp, Tiết khí): nút quay lại, tiêu đề, phần cuộn. */
export function TrangCon({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <Screen avoidKeyboard={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/lich'))}
        style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}
      >
        <Icon name="back" size={24} color={light.ink} />
      </Pressable>
      <H1>{title}</H1>
      {sub ? <Body>{sub}</Body> : null}
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {children}
      </ScrollView>
    </Screen>
  );
}
