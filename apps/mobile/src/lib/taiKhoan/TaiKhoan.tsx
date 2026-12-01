import type { User } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { layTinhHinh } from '../lamRo/api';
import type { TinhHinh } from '../lamRo/thuan';
import { useStore } from '../store';
import { coTaiKhoan } from './cauHinh';
import { sb } from './client';
import { hoSoLenMay } from './thuan';

interface TaiKhoanCtx {
  /** Đã cấu hình Supabase (chưa thì ẩn tài khoản và Làm rõ ảnh). */
  co: boolean;
  /** Đã đọc xong phiên đăng nhập đang có. */
  sanSang: boolean;
  /** Người đang đăng nhập bằng tài khoản thật (Apple / Google / email); ẩn danh coi như chưa. */
  nguoi: User | null;
  /** Lượt làm rõ ảnh, máy sửa ảnh có chạy không. Null khi chưa đăng nhập / chưa hỏi được. */
  tinhHinh: TinhHinh | null;
  taiLaiTinhHinh: () => Promise<TinhHinh | null>;
}

const Ctx = createContext<TaiKhoanCtx>({ co: false, sanSang: true, nguoi: null, tinhHinh: null, taiLaiTinhHinh: async () => null });

/**
 * Tài khoản (hồ sơ): vào app dùng mọi thứ không cần đăng nhập; chỉ khi bấm Làm rõ ảnh (AI) mới mời tạo hồ sơ (Khoa chốt
 * 30/11/2026). Đăng nhập rồi thì đưa hồ sơ đã nhập trên máy (tên, giới tính, nhóm tuổi, xưng hô, tôn giáo...) lên máy chủ,
 * đổi trên máy là cập nhật theo. Địa chỉ nhà, ảnh thờ, ngày giỗ vẫn chỉ nằm trên máy.
 */
export function TaiKhoanProvider({ children }: { children: ReactNode }) {
  const { state, ready } = useStore();
  const co = coTaiKhoan();
  const [sanSang, setSanSang] = useState(!co);
  const [user, setUser] = useState<User | null>(null);
  const [tinhHinh, setTinhHinh] = useState<{ uid: string; th: TinhHinh } | null>(null);

  useEffect(() => {
    const s = sb();
    if (!s) return;
    let song = true;
    s.auth
      .getSession()
      .then(({ data }) => {
        if (!song) return;
        setUser(data.session?.user ?? null);
        setSanSang(true);
      })
      .catch(() => song && setSanSang(true));
    const { data } = s.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      setSanSang(true);
    });
    return () => {
      song = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const nguoi = user && !user.is_anonymous ? user : null;
  const uid = nguoi?.id ?? null;

  // hồ sơ lên máy chủ: lúc đăng nhập, và mỗi khi người dùng đổi thông tin trên máy (gộp các lần đổi liền nhau)
  const hoSo = JSON.stringify(hoSoLenMay(state));
  useEffect(() => {
    if (!uid || !ready) return;
    const t = setTimeout(() => {
      sb()
        ?.from('profiles')
        .update(JSON.parse(hoSo))
        .eq('id', uid)
        .then(
          () => {},
          () => {},
        );
    }, 800);
    return () => clearTimeout(t);
  }, [uid, hoSo, ready]);

  const taiLaiTinhHinh = useCallback(async () => {
    if (!uid) return null;
    try {
      const th = await layTinhHinh();
      setTinhHinh({ uid, th });
      return th;
    } catch {
      return null;
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    let song = true;
    layTinhHinh()
      .then((th) => song && setTinhHinh({ uid, th }))
      .catch(() => {});
    return () => {
      song = false;
    };
  }, [uid]);

  const value: TaiKhoanCtx = {
    co,
    sanSang,
    nguoi,
    tinhHinh: tinhHinh && tinhHinh.uid === uid ? tinhHinh.th : null,
    taiLaiTinhHinh,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTaiKhoan = () => useContext(Ctx);
