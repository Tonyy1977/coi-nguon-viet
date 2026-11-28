/** Tôn giáo người dùng chọn ở tab Tôn giáo. Quyết định bàn thờ trên ở Thờ phụng và các bài khấn / cầu nguyện. */
export type TonGiao = 'phat' | 'cong' | 'khong';

export const TON_GIAO: { key: TonGiao; label: string; /** các vị thờ ở bàn thờ trên */ ban: string }[] = [
  { key: 'phat', label: 'Phật giáo', ban: 'Thích Ca, Quan Âm' },
  { key: 'cong', label: 'Công giáo', ban: 'Chúa, Đức Mẹ' },
  { key: 'khong', label: 'Không', ban: 'Ngũ tự (thờ Ngũ Vị Gia Thần)' },
];

export const tenTonGiao = (t: TonGiao) => TON_GIAO.find((x) => x.key === t)?.label ?? '';
