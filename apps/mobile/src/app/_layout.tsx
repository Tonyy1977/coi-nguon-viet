import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '@/lib/store';

function Gate() {
  const { ready } = useStore();
  if (!ready) return null;
  return (
    <>
      {/* App dùng nền sáng; màn tối (bàn thờ, Phật đường) tự đổi chữ thanh trạng thái sang sáng */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Gate />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
