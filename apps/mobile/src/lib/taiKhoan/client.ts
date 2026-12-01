import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { SUPABASE_KEY, SUPABASE_URL, coTaiKhoan } from './cauHinh';

let client: SupabaseClient | null = null;

/**
 * Kết nối Supabase (tạo một lần, khi cần). Chưa cấu hình thì trả về null: chỗ gọi ẩn tài khoản / Làm rõ ảnh.
 * Bản web giữ phiên đăng nhập trong bộ nhớ của trình duyệt (mặc định của supabase-js) và tự đọc mã trả về khi quay lại
 * từ Apple / Google (/dang-nhap?code=...). Bản điện thoại giữ phiên bằng AsyncStorage, làm mới phiên khi app mở lại.
 */
export function sb(): SupabaseClient | null {
  if (!coTaiKhoan()) return null;
  if (!client) {
    const web = Platform.OS === 'web';
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        ...(web ? {} : { storage: AsyncStorage, lock: processLock }),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: web,
        flowType: 'pkce',
      },
    });
    if (!web) {
      // app nằm nền thì thôi làm mới phiên, mở lại thì làm tiếp (theo hướng dẫn của Supabase cho React Native)
      AppState.addEventListener('change', (s) => {
        if (s === 'active') client?.auth.startAutoRefresh();
        else client?.auth.stopAutoRefresh();
      });
    }
  }
  return client;
}
