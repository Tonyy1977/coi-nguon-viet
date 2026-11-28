import { useIsFocused } from 'expo-router';
import type { StatusBarProps } from 'expo-status-bar';
import { useEffect, useId } from 'react';
import { dark, light } from '@/lib/theme';

export type { StatusBarProps };

/** Các màn đang hiện có khai thanh trạng thái, màn mở sau cùng nằm cuối. */
const stack: { id: string; color: string }[] = [];

function apply() {
  const color = stack.length ? stack[stack.length - 1].color : light.bg;
  let m = document.querySelector('meta[name="theme-color"]');
  if (!m) {
    m = document.createElement('meta');
    m.setAttribute('name', 'theme-color');
    document.head.appendChild(m);
  }
  if (m.getAttribute('content') !== color) m.setAttribute('content', color);
}

/**
 * Thanh trạng thái cho bản web. iPhone (iOS 15 trở lên) và Android tô thanh trạng thái theo thẻ theme-color của trang,
 * nên ở đây đổi thẻ đó theo màn đang hiện: màn tối (chữ sáng, style "light") thì nền tối, còn lại nền sáng như app.
 * Chỉ màn đang hiện mới tính (màn nằm dưới, tab đang ẩn thì thôi).
 */
export function StatusBar({ style }: StatusBarProps) {
  const id = useId();
  const focused = useIsFocused();
  const color = style === 'light' ? dark.bg : light.bg;
  useEffect(() => {
    if (!focused) return;
    stack.push({ id, color });
    apply();
    return () => {
      const i = stack.findIndex((x) => x.id === id);
      if (i >= 0) stack.splice(i, 1);
      apply();
    };
  }, [focused, color, id]);
  return null;
}
