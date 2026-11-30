/**
 * Tôn giáo người dùng chọn ở tab Tôn giáo: quyết định bàn thờ trên, bàn thờ gia tiên và nghi thức (thắp hương / nến, bài khấn /
 * cầu nguyện) ở Thờ phụng. 'khong' hiện ra là "Khác" (Khoa đổi tên 29/11/2026): thờ Ngũ Vị Gia Thần và gia tiên.
 */
export type TonGiao = 'phat' | 'cong' | 'khong';

export const TON_GIAO: { key: TonGiao; label: string; /** dòng "Bàn thờ: ..." ở tab Tôn giáo */ ban: string }[] = [
  { key: 'phat', label: 'Phật giáo', ban: 'Phật, Quan Âm, Gia tiên' },
  { key: 'cong', label: 'Công giáo', ban: 'Chúa, Đức Mẹ, Gia tiên' },
  { key: 'khong', label: 'Khác', ban: 'Ngũ Vị Gia Thần, Gia tiên' },
];

export const tenTonGiao = (t: TonGiao) => TON_GIAO.find((x) => x.key === t)?.label ?? '';
