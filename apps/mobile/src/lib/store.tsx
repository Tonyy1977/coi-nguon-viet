import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Gio } from './gio';
import type { SuKien } from './suKien';
import { BAN_THO_INITIAL, BanTho } from './banTho';
import { GiaChu, VanKhanRieng } from './vankhan';
import { GioiTinh, NhomTuoi, tenHienThi, tenTrongPhatDuong } from './hoSo';
import { XungHo } from './theme';
import type { TonGiao } from './tonGiao';

export interface Profile {
  /** Nhân vật và cách xưng hô. Màn đầu suy ra từ giới tính + nhóm tuổi (hoSo.ts); đổi lại được ở trang Tôn giáo. */
  xungHo: XungHo | null;
  /** Tên hiển thị (không bắt buộc). Trống thì hiện theo xưng hô (Anh, Chị...), không gắn nhãn "Phật tử". */
  ten: string;
  hasPhoto: boolean;
  photoUri?: string;
  gioiTinh?: GioiTinh;
  nhomTuoi?: NhomTuoi;
  /** Phật giáo: hiện trong Phật đường thay tên hiển thị. Nhập ở trang Tôn giáo. */
  phapDanh?: string;
  /** Công giáo: ghép trước tên, vd "Giuse Minh". Nhập ở trang Tôn giáo. */
  tenThanh?: string;
}

export interface NotifPrefs {
  mung1Ram: boolean;
  ngayVia: boolean;
  tungToi: boolean;
  chua: boolean;
  /** Cúng Thần Tài: sáng mùng 2 và 16 âm lịch, tối hôm trước vía Thần Tài (mùng 10 tháng Giêng). Mặc định tắt, hỏi khi mở bàn lần đầu. */
  thanTai: boolean;
  /** Cúng ông Công ông Táo: tối hôm trước ngày 23 tháng Chạp. Mặc định tắt, hỏi khi mở bàn lần đầu. */
  ongTao: boolean;
}

/** Chùa người dùng muốn có trên app nhưng chưa tham gia. Hiện chỉ lưu trên máy. */
export interface ChuaMoi {
  id: string;
  ten: string;
  city: string;
  /** Người liên hệ ở chùa (thầy, ban quản trị...) */
  nguoi?: string;
  sdt?: string;
  /** Bản cũ lưu một ô liên hệ chung */
  lienHe?: string;
}

export interface AppState {
  onboarded: boolean;
  profile: Profile;
  follows: string[];
  notif: NotifPrefs;
  gio: Gio[];
  /** Sinh nhật, kỷ niệm cưới, sự kiện khác (suKien.ts). Chỉ lưu trên máy. */
  suKien: SuKien[];
  /** Thông tin gia chủ cho văn khấn, nhập một lần. Chỉ lưu trên máy. */
  giaChu: GiaChu;
  /** Bài văn khấn người dùng tự soạn. Chỉ lưu trên máy. */
  vanKhanRieng: VanKhanRieng[];
  /** Bàn thờ: vị tượng đang chọn và ảnh thờ gia tiên. Ảnh nằm trên máy. */
  banTho: BanTho;
  /** Chùa đã mời, chưa có trên app */
  chuaMoi: ChuaMoi[];
  /** Trang kinh đang đọc dở, theo id kinh */
  kinhPage: Record<string, number>;
  kinhFont: number;
  /** Các chùa đã tắt chuông thông báo */
  muted: string[];
  /** Lịch sử tham dự (riêng tư, chỉ mình thấy). Ngồi vào chỗ là điểm danh, mỗi chùa mỗi ngày một lần. */
  attendance: { date: string; templeId: string }[];
  /**
   * Tôn giáo: quyết định bàn thờ trên ở Thờ phụng, các bài khấn, và danh sách chùa / nhà thờ. Người mới mặc định Ngũ tự
   * ('khong'); lần đầu vào Thờ phụng được hỏi một lần, đổi lại ở trang Tôn giáo.
   */
  tonGiao: TonGiao;
  /** Đã tự chọn đạo (ở Thờ phụng hoặc trang Tôn giáo): thôi hỏi ở bàn thờ. */
  daChonDao?: boolean;
  /** Đã hỏi bật nhắc (lúc có ngày giỗ đầu tiên): không hỏi lại, công tắc vẫn ở mục Tôi. */
  daHoiNhac?: boolean;
  /** Đã hỏi bật nhắc của bàn Thần Tài / Ông Táo (lần đầu mở bàn đó): không hỏi lại, công tắc ở mục Tôi. */
  hoiNhacBan?: Partial<Record<'than-tai' | 'ong-tao', boolean>>;
}

export type { TonGiao };

export const INITIAL: AppState = {
  onboarded: false,
  profile: { xungHo: null, ten: '', hasPhoto: false },
  follows: [],
  notif: { mung1Ram: true, ngayVia: true, tungToi: true, chua: true, thanTai: false, ongTao: false },
  gio: [],
  suKien: [],
  giaChu: { hoTen: '', diaChi: '', xung: 'con' },
  vanKhanRieng: [],
  banTho: BAN_THO_INITIAL,
  chuaMoi: [],
  kinhPage: {},
  kinhFont: 2,
  muted: [],
  attendance: [],
  tonGiao: 'khong',
};

// Khoá riêng của Cội Nguồn Việt: không đọc/ghi chung dữ liệu với Chùa App 3D khi cùng chạy trên Expo Go.
const KEY = 'coi-nguon-viet/state/v1';

interface Ctx {
  ready: boolean;
  state: AppState;
  patch: (p: Partial<AppState>) => void;
  setProfile: (p: Partial<Profile>) => void;
  toggleFollow: (id: string) => void;
  toggleMute: (id: string) => void;
  addGio: (g: Omit<Gio, 'id'>) => void;
  removeGio: (id: string) => void;
  updateGio: (id: string, g: Omit<Gio, 'id'>) => void;
  addSuKien: (e: Omit<SuKien, 'id'>) => void;
  updateSuKien: (id: string, e: Omit<SuKien, 'id'>) => void;
  removeSuKien: (id: string) => void;
  reset: () => void;
  /** Tên hiện ở mục Tôi và các chỗ chung (hoSo.tenHienThi) */
  displayName: string;
  /** Tên hiện trong Phật đường: pháp danh, tên, hoặc xưng hô */
  tenPhatDuong: string;
}

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<AppState>(INITIAL);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          try {
            const saved = JSON.parse(raw) as Partial<AppState>;
            // Dữ liệu cũ lưu nhắc trước 3 ngày dưới tên nhacTruoc3: đổi sang tên mới.
            const gio = (saved.gio ?? []).map((g) => {
              const { nhacTruoc3, ...rest } = g as Gio & { nhacTruoc3?: boolean };
              return { ...rest, nhacTruoc: rest.nhacTruoc ?? nhacTruoc3 ?? true };
            });
            setState({ ...INITIAL, ...saved, gio, giaChu: { ...INITIAL.giaChu, ...saved.giaChu }, banTho: { ...INITIAL.banTho, ...saved.banTho }, profile: { ...INITIAL.profile, ...saved.profile }, notif: { ...INITIAL.notif, ...saved.notif } });
          } catch {
            // dữ liệu hỏng thì bắt đầu lại
          }
        }
      })
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const patch = useCallback((p: Partial<AppState>) => setState((s) => ({ ...s, ...p })), []);
  const setProfile = useCallback(
    (p: Partial<Profile>) => setState((s) => ({ ...s, profile: { ...s.profile, ...p } })),
    [],
  );
  const toggleFollow = useCallback(
    (id: string) =>
      setState((s) => ({
        ...s,
        follows: s.follows.includes(id) ? s.follows.filter((x) => x !== id) : [...s.follows, id],
      })),
    [],
  );
  const toggleMute = useCallback(
    (id: string) =>
      setState((s) => ({
        ...s,
        muted: s.muted.includes(id) ? s.muted.filter((x) => x !== id) : [...s.muted, id],
      })),
    [],
  );
  const addGio = useCallback(
    (g: Omit<Gio, 'id'>) =>
      setState((s) => ({ ...s, gio: [...s.gio, { ...g, id: `g${Date.now()}${s.gio.length}` }] })),
    [],
  );
  const removeGio = useCallback(
    (id: string) => setState((s) => ({ ...s, gio: s.gio.filter((g) => g.id !== id) })),
    [],
  );

  const updateGio = useCallback(
    (id: string, g: Omit<Gio, 'id'>) =>
      setState((s) => ({ ...s, gio: s.gio.map((x) => (x.id === id ? { ...g, id } : x)) })),
    [],
  );
  const addSuKien = useCallback(
    (e: Omit<SuKien, 'id'>) => setState((s) => ({ ...s, suKien: [...s.suKien, { ...e, id: `e${Date.now()}${s.suKien.length}` }] })),
    [],
  );
  const updateSuKien = useCallback(
    (id: string, e: Omit<SuKien, 'id'>) => setState((s) => ({ ...s, suKien: s.suKien.map((x) => (x.id === id ? { ...e, id } : x)) })),
    [],
  );
  const removeSuKien = useCallback((id: string) => setState((s) => ({ ...s, suKien: s.suKien.filter((x) => x.id !== id) })), []);
  const reset = useCallback(() => setState(INITIAL), []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      state,
      patch,
      setProfile,
      toggleFollow,
      toggleMute,
      addGio,
      removeGio,
      updateGio,
      addSuKien,
      updateSuKien,
      removeSuKien,
      reset,
      displayName: tenHienThi(state.profile, state.tonGiao ?? 'khong'),
      tenPhatDuong: tenTrongPhatDuong(state.profile, state.tonGiao ?? 'khong'),
    }),
    [ready, state, patch, setProfile, toggleFollow, toggleMute, addGio, removeGio, updateGio, addSuKien, updateSuKien, removeSuKien, reset],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore phải nằm trong StoreProvider');
  return c;
}
