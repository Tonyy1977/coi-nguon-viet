import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Gio } from './gio';
import { BAN_THO_INITIAL, BanTho } from './banTho';
import { GiaChu, VanKhanRieng } from './vankhan';
import { XungHo } from './theme';
import type { TonGiao } from './tonGiao';

export interface Profile {
  xungHo: XungHo | null;
  /** Pháp danh hoặc tên. Trống thì hiện là "Phật tử". */
  ten: string;
  hasPhoto: boolean;
  photoUri?: string;
}

export interface NotifPrefs {
  mung1Ram: boolean;
  ngayVia: boolean;
  tungToi: boolean;
  chua: boolean;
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
  /** Tôn giáo chọn ở tab Tôn giáo: quyết định bàn thờ trên ở Thờ phụng, các bài khấn, và danh sách chùa / nhà thờ. */
  tonGiao: TonGiao;
}

export type { TonGiao };

export const INITIAL: AppState = {
  onboarded: false,
  profile: { xungHo: null, ten: '', hasPhoto: false },
  follows: [],
  notif: { mung1Ram: true, ngayVia: true, tungToi: true, chua: true },
  gio: [],
  giaChu: { hoTen: '', diaChi: '', xung: 'con' },
  vanKhanRieng: [],
  banTho: BAN_THO_INITIAL,
  chuaMoi: [],
  kinhPage: {},
  kinhFont: 2,
  muted: [],
  attendance: [],
  tonGiao: 'phat',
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
  reset: () => void;
  displayName: string;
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
      reset,
      displayName: state.profile.ten.trim() || 'Phật tử',
    }),
    [ready, state, patch, setProfile, toggleFollow, toggleMute, addGio, removeGio, updateGio, reset],
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore phải nằm trong StoreProvider');
  return c;
}
