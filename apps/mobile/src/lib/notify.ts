import * as Notifications from 'expo-notifications';
import { lichNhac } from './nhac';
import type { AppState } from './store';

// Bản web dùng notify.web.ts (nhắc bằng web push qua máy chủ nhắc), không dùng file này.

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function askPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.status === 'granted') return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.status === 'granted';
}

/**
 * Quyền thông báo trên máy này: 'chua' = chưa hỏi (hỏi được), 'granted' / 'denied' = đã trả lời, 'khong-ho-tro' = máy không
 * nhận được (chỉ có ở bản web). Dùng để chỉ hỏi bật nhắc khi còn hỏi được.
 */
export type TrangThaiNhac = 'chua' | 'granted' | 'denied' | 'khong-ho-tro';
export async function trangThaiNhac(): Promise<TrangThaiNhac> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.status === 'granted') return 'granted';
  return cur.status === 'undetermined' || cur.canAskAgain ? 'chua' : 'denied';
}

/** Câu dặn thêm dưới phần nhắc nhở. Trên điện thoại không cần; bản web dặn cách bật (thêm vào màn hình chính...). */
export function ghiChuNhac(): string | null {
  return null;
}

/**
 * Đặt lại toàn bộ nhắc nhở trên máy theo cài đặt hiện tại. Nhắc chạy ngay trên
 * điện thoại, không cần mạng hay máy chủ. Gọi lại mỗi khi cài đặt hoặc ngày giỗ đổi.
 */
export async function rescheduleAll(state: AppState): Promise<number> {
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();
  const { mot, hangNgay } = lichNhac(state, new Date());
  // `data.url`: bấm vào thông báo thì mở màn đó (useMoTuThongBao trong src/app/_layout.tsx), vd. nhắc tụng kinh → Phật đường của chùa
  for (const n of mot) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, ...(n.url ? { data: { url: n.url } } : null) },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.when },
    });
  }
  for (const n of hangNgay) {
    await Notifications.scheduleNotificationAsync({
      content: { title: n.title, body: n.body, ...(n.url ? { data: { url: n.url } } : null) },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: n.hour, minute: n.minute },
    });
  }
  return mot.length + hangNgay.length;
}

/** Xóa tài khoản: bỏ hết nhắc đã đặt (không còn nhắc giỗ của dữ liệu đã xóa). */
export async function xoaHetNhac(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Địa chỉ nhận thông báo đẩy của máy này, để máy sửa ảnh báo "ảnh đã làm rõ xong". Bản điện thoại chưa nhận thông báo đẩy
 * từ máy chủ (cần dựng app với khoá Apple / Google), nên chưa có: mở bàn thờ là thấy kết quả.
 */
export async function diaChiNhanThongBao(): Promise<string | null> {
  return null;
}
