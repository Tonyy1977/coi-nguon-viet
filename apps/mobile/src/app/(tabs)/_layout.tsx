import { Redirect, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { CoiTabBar } from '@/components/CoiTabBar';
import { HoiBatNhac } from '@/components/HoiBatNhac';
import { rescheduleAll } from '@/lib/notify';
import { useStore } from '@/lib/store';

export default function TabsLayout() {
  const { state } = useStore();
  // Đặt lại nhắc nhở trên máy mỗi khi cài đặt, chùa theo dõi, ngày giỗ hoặc sự kiện gia đình đổi.
  useEffect(() => {
    if (state.onboarded) rescheduleAll(state).catch(() => {});
  }, [state.onboarded, state.notif, state.follows, state.muted, state.gio, state.suKien, state.tonGiao]);
  if (!state.onboarded) return <Redirect href="/onboarding" />;
  return (
    <>
    <Tabs tabBar={(props) => <CoiTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Trang chủ' }} />
      {/* Bàn thờ vẫn là màn cũ, nay nằm ở tab Thờ phụng */}
      <Tabs.Screen name="ban-tho" options={{ title: 'Thờ phụng' }} />
      {/* Chùa nằm trong Tôn giáo: chọn Phật giáo hiện chùa, Công giáo hiện nhà thờ */}
      <Tabs.Screen name="ton-giao" options={{ title: 'Tôn giáo' }} />
      <Tabs.Screen name="lich" options={{ title: 'Lịch âm' }} />
      <Tabs.Screen name="toi" options={{ title: 'Tôi' }} />
    </Tabs>
    {/* màn đầu không còn bước thông báo: hỏi bật nhắc khi đã có ngày giỗ đầu tiên */}
    <HoiBatNhac />
    </>
  );
}
