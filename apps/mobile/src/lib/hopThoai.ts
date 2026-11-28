/** Phần của nút hộp thoại dùng để xếp (AlertButton của React Native có thêm onPress). */
export type NutHopThoai = { text?: string; style?: 'default' | 'cancel' | 'destructive' };

/**
 * Xếp nút hộp thoại như iPhone: 2 nút thì nằm ngang, nút Hủy bên trái; 1 nút hoặc từ 3 nút trở lên thì xếp dọc,
 * nút Hủy dưới cùng. Không có nút nào thì có một nút OK.
 */
export function xepNut<T extends NutHopThoai>(buttons: readonly T[] | undefined): { ngang: boolean; nut: (T | NutHopThoai)[] } {
  if (!buttons || buttons.length === 0) return { ngang: false, nut: [{ text: 'OK' }] };
  const huy = buttons.filter((b) => b.style === 'cancel');
  const khac = buttons.filter((b) => b.style !== 'cancel');
  if (buttons.length === 2) return { ngang: true, nut: [...huy, ...khac] };
  return { ngang: false, nut: [...khac, ...huy] };
}
