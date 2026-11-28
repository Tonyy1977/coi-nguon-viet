import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays, upcomingObservances } from '@chua/lunar';
import { gioSapToi } from './gio';
import { TEMPLES } from './mock';
import { AppState } from './store';
import { fmtSolar } from './gio';
import { todaySolar } from './time';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.status === 'granted') return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.status === 'granted';
}

function at(d: { day: number; month: number; year: number }, hour: number, minute = 0) {
  return new Date(d.year, d.month - 1, d.day, hour, minute, 0, 0);
}

/**
 * Đặt lại toàn bộ nhắc nhở trên máy theo cài đặt hiện tại. Nhắc chạy ngay trên
 * điện thoại, không cần mạng hay máy chủ. Gọi lại mỗi khi cài đặt hoặc ngày giỗ đổi.
 */
export async function rescheduleAll(state: AppState): Promise<number> {
  if (Platform.OS === 'web') return 0;
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') return 0;

  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  const today = todaySolar(now);
  let count = 0;

  const schedule = async (when: Date, title: string, body: string) => {
    if (when.getTime() <= now.getTime()) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
    count += 1;
  };

  // Mùng 1, Rằm và ngày vía: nhắc 7:00 tối hôm trước. Nhắc 1 lần dù theo dõi nhiều chùa.
  if (state.notif.mung1Ram || state.notif.ngayVia) {
    for (const o of upcomingObservances(today, 60)) {
      for (const ob of o.observances) {
        const monthly = ob.kind === 'monthly';
        if (monthly ? !state.notif.mung1Ram : !state.notif.ngayVia) continue;
        const eve = addDays(o.solar, -1);
        await schedule(at(eve, 19), `Mai là ${ob.nameVi}`, `${fmtSolar(o.solar)} (dương lịch)`);
      }
    }
  }

  // Ngày giỗ: trước 1 tuần (7 ngày) lúc 9:00 và sáng hôm đó lúc 7:00.
  for (const g of state.gio) {
    const toi = gioSapToi(g, today);
    if (!toi) continue;
    if (g.nhacTruoc) {
      await schedule(at(addDays(toi.solar, -7), 9), `Còn 1 tuần nữa là giỗ ${g.ten}`, fmtSolar(toi.solar));
    }
    if (g.nhacSang) {
      await schedule(at(toi.solar, 7), `Hôm nay giỗ ${g.ten}`, `${g.ngay}/${g.thang} âm lịch`);
    }
  }

  // Tụng kinh buổi tối của chùa đã theo dõi: nhắc 15 phút trước, lặp hằng ngày.
  if (state.notif.tungToi) {
    for (const t of TEMPLES.filter((x) => state.follows.includes(x.id) && !state.muted.includes(x.id))) {
      const [h, m] = t.tungGio.split(':').map(Number);
      const total = h * 60 + m - 15;
      await Notifications.scheduleNotificationAsync({
        content: { title: `${t.name} sắp tụng kinh`, body: `${t.tungGio} · vào Phật đường` },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: Math.floor(total / 60),
          minute: total % 60,
        },
      });
      count += 1;
    }
  }

  return count;
}
