import type { IconName } from '@/components/Icon';
import { FONT_CAP, emWidth } from './textFit';

/** Các tab theo ảnh thiết kế Cội Nguồn Việt; khoá là tên file trong src/app/(tabs). */
export const TABS: Record<string, { label: string; icon: IconName; iconOn?: IconName }> = {
  index: { label: 'Trang chủ', icon: 'home', iconOn: 'home-fill' },
  'ban-tho': { label: 'Thờ phụng', icon: 'incense' },
  'ton-giao': { label: 'Tôn giáo', icon: 'book-open' },
  lich: { label: 'Lịch âm', icon: 'calendar-dots' },
  toi: { label: 'Tôi', icon: 'user' },
};

/** Tab có nền tối (bàn thờ): nền quanh thanh tab và chữ thanh trạng thái đổi theo. */
export const DARK_TABS = new Set(['ban-tho']);

/** Kích thước thanh tab nổi (pt). */
export const TAB_BAR = { padTop: 6, padSide: 10, itemH: 58, pad: 3, border: 1, label: 12 };

/** Đệm dưới của thanh tab: chừa thanh home của máy, ít nhất 10. */
export const tabBarBottomPad = (insetBottom: number) => Math.max(insetBottom - 8, 10);

/** Tổng chiều cao thanh tab (kể cả phần đệm), để trang chủ biết còn bao nhiêu chỗ ở màn hình đầu tiên. */
export function tabBarHeight(insetBottom: number): number {
  return TAB_BAR.padTop + TAB_BAR.itemH + 2 * (TAB_BAR.pad + TAB_BAR.border) + tabBarBottomPad(insetBottom);
}

/**
 * Cỡ chữ nhãn tab: theo cỡ chữ của máy (tối đa 1,15 lần) nhưng nhỏ lại nếu nhãn dài nhất ("Thờ phụng")
 * không vừa ô, để các nhãn không dính nhau hay bị cắt.
 */
export function tabLabelSize(W: number, fontScale: number): number {
  const itemW = (W - 2 * TAB_BAR.padSide - 2 * (TAB_BAR.pad + TAB_BAR.border)) / Object.keys(TABS).length;
  const maxEm = Math.max(...Object.values(TABS).map((t) => emWidth(t.label, true)));
  return Math.min(TAB_BAR.label * Math.min(FONT_CAP, Math.max(0.85, fontScale || 1)), (itemW - 6) / maxEm);
}
