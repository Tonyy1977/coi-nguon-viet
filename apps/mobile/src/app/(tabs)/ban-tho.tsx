import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Image, LayoutAnimation, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Candles } from '@/components/ban-tho3d/Candles';
import { Censer } from '@/components/ban-tho3d/Censer';
import { Glow } from '@/components/ban-tho3d/Glow';
import { Rays } from '@/components/ban-tho3d/Rays';
import { LanternGlow, SoftGlow } from '@/components/ban-tho3d/SoftGlow';
import { LamRoAnh } from '@/components/ban-tho3d/LamRoAnh';
import { ThemAnhModal } from '@/components/ban-tho3d/ThemAnhModal';
import { layAnh } from '@/components/ban-tho3d/layAnh';
import { SuaAnh } from '@/components/ban-tho3d/SuaAnh';
import { ChonDao } from '@/components/ban-tho3d/ChonDao';
import { HoiNhacBan } from '@/components/ban-tho3d/HoiNhacBan';
import { ACCENT, Actions, Chip, EDGE, FR, Frame, GOLD, NutThap, PAD, Plinth, Tang, kieuTenAnh, vaoLongAnh } from '@/components/ban-tho3d/ui';
import { KhanPanel } from '@/components/ban-tho/KhanPanel';
import { Screen } from '@/components/ui';
import { anhUri, luuAnh, xoaAnh } from '@/lib/anh';
import { BAN_RIENG_SKIN, BOTTOM, BOTTOM_SKIN, TOP, TOP_SKIN } from '@/lib/ban-tho-skin';
import { AnhTho, BanDuoi, BanRieng, MAX_ANH_THO, TuongId, banDuoiCuaDao, banDuoiHienTai, chonTuong, gioCuaAnh, laBanDuoi, tuongCuaDao, tuongHienTai } from '@/lib/banTho';
import { BURN_MS, NEN_MS, huongState } from '@/lib/huong';
import { viecChuaXong } from '@/lib/lamRo/api';
import type { TrangThaiViec } from '@/lib/lamRo/thuan';
import { layNhap, type NhapThemAnh } from '@/lib/nhapAnh';
import { useStore } from '@/lib/store';
import { useTaiKhoan } from '@/lib/taiKhoan/TaiKhoan';
import { emWidth } from '@/lib/textFit';
import { dark } from '@/lib/theme';
import { todaySolar } from '@/lib/time';
import { KHAN_TREN } from '@/lib/vankhan';
import { docFor } from '@/lib/vankhan-doc';

const CTRL_TOP = 18 + 4 + 34 + 6 + 44 + 8;
const CTRL_TOP_KHAN = 18 + 4 + 44 + 8;
const CTRL_BOT = 44 + 8;

export default function BanThoTab() {
  const { state, patch } = useStore();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const bt = state.banTho;
  // Bàn thờ trên theo tôn giáo chọn ở tab Tôn giáo: Phật giáo (Thích Ca, Quan Âm), Công giáo (Chúa, Đức Mẹ), Không (Ngũ tự)
  const dao = state.tonGiao ?? 'khong';
  const dsTuong = tuongCuaDao(dao);
  const tuong = tuongHienTai(bt, dao);
  const nen = tuong.thap === 'nen';
  const cong = dao === 'cong';
  // mỗi vị một bàn, mỗi bàn một trạng thái hương / nến
  const [litTs, setLitTs] = useState<Partial<Record<TuongId, number | null>>>({});
  // bàn gia tiên: hương và nến (Công giáo) thắp riêng
  const [litBh, setLitBh] = useState<number | null>(null);
  const [litBn, setLitBn] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [khan, setKhan] = useState<null | 'phat' | 'tien'>(null);
  const [xemHet, setXemHet] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [modal, setModal] = useState<null | 'them' | 'sua'>(null);
  /** Thay hình: ảnh vừa chọn / chụp đang ở màn Chỉnh ảnh thờ, lưu vào ảnh thờ nào */
  const [suaCho, setSuaCho] = useState<{ a: AnhTho; uri: string } | null>(null);
  /** độ cuộn ngang của hàng ảnh thờ: tên ảnh đang chọn vẽ ở lớp trên cùng phải chạy theo khung ảnh */
  const [cuonX] = useState(() => new Animated.Value(0));
  // bàn dưới: Gia tiên, Thần Tài, Ông Táo (Công giáo chỉ có Gia tiên). Bàn Thần Tài / Ông Táo thắp hương riêng từng bàn.
  const dsDuoi = banDuoiCuaDao(dao);
  const coChonDuoi = dsDuoi.length > 1;
  const [chonTay, setChonTay] = useState<{ ngay: string; ban: BanDuoi } | null>(null);
  const [litRieng, setLitRieng] = useState<Partial<Record<BanRieng, number | null>>>({});
  const [hoiNhac, setHoiNhac] = useState<BanRieng | null>(null);
  // Làm rõ ảnh (AI) cho ảnh thờ đã lưu: mở màn làm rõ cho ảnh nào (và việc nào, khi mở lại việc đã gửi)
  const { co, nguoi } = useTaiKhoan();
  const [lamRoCho, setLamRoCho] = useState<{ anhId: string; viecId?: string } | null>(null);
  /** việc làm rõ chưa xong hẳn của từng ảnh thờ (đang chờ, đang sửa, xong mà chưa chọn) */
  const [viecAnh, setViecAnh] = useState<Record<string, { id: string; trang_thai: TrangThaiViec }>>({});
  const [lanHoi, setLanHoi] = useState(0);
  const daBao = useRef(new Set<string>());
  // ảnh đang mở màn làm rõ: việc của ảnh đó xong thì màn ấy tự hiện kết quả, không báo thêm hộp thoại
  const anhDangLamRo = useRef<string | null>(null);
  const moLamRo = (anhId: string, viecId?: string) => {
    anhDangLamRo.current = anhId;
    setLamRoCho({ anhId, viecId });
  };
  /** bản web quay về sau đăng nhập Apple / Google: mở lại hộp ảnh thờ đang nhập dở */
  const [nhap, setNhap] = useState<NhapThemAnh | null>(null);

  const moKhan = (k: null | 'phat' | 'tien') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setKhan(k);
  };

  // Đồng hồ chạy mỗi giây khi có hương / nến đang cháy và đang xem tab này.
  const anyLit = litBh !== null || litBn !== null || Object.values(litTs).some((v) => v != null) || Object.values(litRieng).some((v) => v != null);
  useEffect(() => {
    if (!focused) return;
    setNow(Date.now());
    if (!anyLit) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [focused, anyLit]);

  const litT = litTs[tuong.id] ?? null;
  const hT = huongState(litT, now, nen ? NEN_MS : BURN_MS);
  // dải bàn gia tiên theo tôn giáo
  const BS = BOTTOM_SKIN[dao];
  // bàn gia tiên: hương cháy 3 phút, nến 7 phút, mỗi thứ một nút thắp riêng
  const hB = huongState(litBh, now, BURN_MS);
  const hBn = huongState(litBn, now, NEN_MS);
  const thapT = () => {
    const n = Date.now();
    setNow(n);
    setLitTs((s) => ({ ...s, [tuong.id]: n }));
  };
  const thapBh = () => {
    const n = Date.now();
    setNow(n);
    setLitBh(n);
  };
  const thapBn = () => {
    const n = Date.now();
    setNow(n);
    setLitBn(n);
  };
  const nutThapB: NutThap[] = [
    ...(BS.nen ? [{ cach: 'nen' as const, onPress: thapBn, burning: hBn.phase === 'burning', ash: hBn.phase === 'ash' }] : []),
    ...(BS.censer ? [{ cach: 'huong' as const, onPress: thapBh, burning: hB.phase === 'burning', ash: hB.phase === 'ash' }] : []),
  ];

  const homNay = todaySolar();
  const giox = gioCuaAnh(bt.anhTho, state.gio, homNay, 0);
  // bàn dưới đang mở: hôm nay có giỗ thì Gia tiên (trừ khi hôm nay đã tự chọn bàn khác), còn lại bàn chọn lần trước
  const ngayKey = `${homNay.year}-${homNay.month}-${homNay.day}`;
  // bấm thông báo nhắc cúng Thần Tài / ông Táo: mở Thờ phụng đúng bàn đó (đường dẫn /ban-tho?ban=...); tự chọn bàn khác thì bỏ
  const { ban: banLink, lamRo: lamRoLink, nhapAnh } = useLocalSearchParams<{ ban?: string; lamRo?: string; nhapAnh?: string }>();
  const banTuLink = laBanDuoi(banLink) ? banLink : null;
  const duoi = banDuoiHienTai({
    dao,
    daLuu: bt.banDuoi,
    coGio: giox.length > 0,
    chonHomNay: banTuLink ?? (chonTay?.ngay === ngayKey ? chonTay.ban : null),
  });
  const rieng: BanRieng | null = duoi === 'gia-tien' ? null : duoi;
  const hR = huongState(rieng ? (litRieng[rieng] ?? null) : null, now, BURN_MS);
  const thapR = () => {
    if (!rieng) return;
    const n = Date.now();
    setNow(n);
    setLitRieng((s) => ({ ...s, [rieng]: n }));
  };
  const chonDuoi = (b: BanDuoi) => {
    if (banTuLink) router.setParams({ ban: undefined });
    setChonTay({ ngay: ngayKey, ban: b });
    if (bt.banDuoi !== b) patch({ banTho: { ...bt, banDuoi: b } });
    setSel(null);
    setMenu(false);
    // lần đầu mở bàn Thần Tài / Ông Táo: hỏi có muốn nhắc ngày cúng không (một lần)
    if (b !== 'gia-tien' && !state.hoiNhacBan?.[b] && !state.notif[b === 'than-tai' ? 'thanTai' : 'ongTao']) setHoiNhac(b);
  };
  const gioList = giox.slice(0, 2);
  const gioDau = giox[0];
  const gioTen = gioList.map((g) => g.anh.ten).join(' và ');
  const gioMode = gioList.length > 0 && !xemHet;
  const laGio = (a: AnhTho) => giox.some((g) => g.anh.id === a.id);

  const doc = useMemo(
    () =>
      docFor(
        khan === 'tien' && rieng
          ? { id: rieng, giaChu: state.giaChu, gio: state.gio, vanKhanRieng: state.vanKhanRieng, tonGiao: dao }
          : khan === 'tien' && gioDau
            ? { id: 'gio', gioId: gioDau.gio.id, giaChu: state.giaChu, gio: state.gio, vanKhanRieng: state.vanKhanRieng, tonGiao: dao }
            : { id: khan === 'tien' ? 'gia-tien' : KHAN_TREN[dao], giaChu: state.giaChu, gio: state.gio, vanKhanRieng: state.vanKhanRieng, tonGiao: dao },
      ),
    [khan, rieng, gioDau?.gio.id, state.giaChu, state.gio, state.vanKhanRieng, dao],
  );

  const setAnh = (anhTho: AnhTho[]) => patch({ banTho: { ...bt, anhTho } });
  const move = (id: string, d: number) => {
    const i = bt.anhTho.findIndex((x) => x.id === id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= bt.anhTho.length) return;
    const n = [...bt.anhTho];
    [n[i], n[j]] = [n[j], n[i]];
    setAnh(n);
  };
  /**
   * Thay hình (khung còn trống: Thêm hình) ngay trên bàn thờ (Khoa 30/11/2026: thêm ảnh thờ lúc chưa có hình thì khung trống, có
   * hình rồi không biết thêm vào đâu). Điện thoại hỏi chọn thư viện hay chụp; web mở thẳng ô chọn ảnh (trình duyệt tự cho chụp).
   */
  const thayHinh = (a: AnhTho) => {
    const lam = async (camera: boolean) => {
      const uri = await layAnh(camera);
      if (uri) setSuaCho({ a, uri }); // qua chỉnh ảnh (cắt 3:4, xoay, nghiêng) rồi mới lưu
    };
    if (Platform.OS === 'web') {
      void lam(false);
      return;
    }
    Alert.alert(anhUri(a.tep) ? 'Thay hình' : 'Thêm hình', a.ten, [
      { text: 'Chọn từ thư viện', onPress: () => void lam(false) },
      { text: 'Chụp ảnh', onPress: () => void lam(true) },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };
  /** Chỉnh ảnh xong: lưu vào đúng ảnh thờ đó, bỏ file ảnh cũ. */
  const luuHinhMoi = async (a: AnhTho, uri: string) => {
    setSuaCho(null);
    try {
      const tep = await luuAnh(uri, a.id);
      xoaAnh(a.tep);
      setAnh(bt.anhTho.map((x) => (x.id === a.id ? { ...x, tep } : x)));
    } catch {
      Alert.alert('Chưa lưu được ảnh', 'Bạn thử chọn lại ảnh.');
    }
  };
  const xoa = (a: AnhTho) =>
    Alert.alert('Gỡ ảnh thờ này?', `Ảnh thờ "${a.ten}" sẽ bị xóa khỏi máy của bạn. Ngày giỗ vẫn giữ trong mục Ngày giỗ.`, [
      { text: 'Giữ lại', style: 'cancel' },
      {
        text: 'Gỡ',
        style: 'destructive',
        onPress: () => {
          xoaAnh(a.tep);
          setAnh(bt.anhTho.filter((x) => x.id !== a.id));
          setSel(null);
        },
      },
    ]);
  const them = () => {
    setMenu(false);
    if (bt.anhTho.length >= MAX_ANH_THO) {
      Alert.alert('Đã đủ ảnh thờ', `Bàn thờ chứa được tối đa ${MAX_ANH_THO} ảnh.`);
      return;
    }
    setModal('them');
  };
  const selAnh = bt.anhTho.find((x) => x.id === sel);
  const anhLamRo = lamRoCho ? bt.anhTho.find((x) => x.id === lamRoCho.anhId) : undefined;

  // Đường dẫn mở Làm rõ ảnh: /ban-tho?lamRo=<ảnh> (bấm thông báo "ảnh đã làm rõ xong", quay về sau đăng nhập), hoặc
  // /ban-tho?nhapAnh=1 (bản web quay về sau đăng nhập lúc đang thêm / sửa ảnh). Đọc một lần rồi xoá khỏi đường dẫn.
  useEffect(() => {
    if (!lamRoLink && nhapAnh !== '1') return;
    let song = true;
    void Promise.resolve().then(() => {
      if (!song) return;
      router.setParams({ lamRo: undefined, nhapAnh: undefined });
      if (nhapAnh === '1') {
        const n = layNhap();
        if (n) {
          const a = n.anhId ? bt.anhTho.find((x) => x.id === n.anhId) : undefined;
          setSel(a ? a.id : null);
          setNhap(n);
          setModal(a ? 'sua' : 'them');
        }
      } else if (lamRoLink && bt.anhTho.some((x) => x.id === lamRoLink)) {
        setSel(lamRoLink);
        moLamRo(lamRoLink);
      }
    });
    return () => {
      song = false;
    };
  }, [lamRoLink, nhapAnh, bt.anhTho]);

  // Việc làm rõ của các ảnh thờ: hỏi khi mở bàn thờ và sau khi đóng màn làm rõ. Ảnh nào đã làm rõ xong mà chưa xem thì báo
  // một lần (mỗi lần mở app); bấm "Để sau" thì nút dưới ảnh đó thành "Xem ảnh đã làm rõ".
  const uid = nguoi?.id ?? null;
  useEffect(() => {
    if (!focused || !uid) return;
    let song = true;
    viecChuaXong()
      .then((ds) => {
        if (!song) return;
        const theoAnh: Record<string, { id: string; trang_thai: TrangThaiViec }> = {};
        for (const v of ds) if (v.anh_tho && !theoAnh[v.anh_tho]) theoAnh[v.anh_tho] = { id: v.id, trang_thai: v.trang_thai };
        setViecAnh(theoAnh);
        const xong = ds.find((v) => v.trang_thai === 'xong' && v.anh_tho && !daBao.current.has(v.id) && bt.anhTho.some((a) => a.id === v.anh_tho));
        if (!xong?.anh_tho) return;
        daBao.current.add(xong.id);
        if (xong.anh_tho === anhDangLamRo.current) return;
        const a = bt.anhTho.find((x) => x.id === xong.anh_tho);
        Alert.alert(`Ảnh "${a?.ten ?? ''}" đã làm rõ xong`, 'Bạn xem trước / sau rồi chọn dùng ảnh mới hay giữ ảnh cũ.', [
          { text: 'Để sau', style: 'cancel' },
          {
            text: 'Xem',
            onPress: () => {
              setSel(xong.anh_tho);
              moLamRo(xong.anh_tho!, xong.id);
            },
          },
        ]);
      })
      .catch(() => {});
    return () => {
      song = false;
    };
  }, [focused, uid, lanHoi, bt.anhTho]);
  const dongLamRo = () => {
    anhDangLamRo.current = null;
    setLamRoCho(null);
    setLanHoi((n) => n + 1);
  };
  const viecSel = selAnh && uid ? viecAnh[selAnh.id] : undefined;
  const nutLamRo = viecSel?.trang_thai === 'xong' ? 'Xem ảnh đã làm rõ' : viecSel ? 'Đang làm rõ…' : 'Làm rõ ảnh (AI)';

  return (
    <Screen bg={dark.bg} pad={12} avoidKeyboard={false} style={{ paddingTop: insets.top + 4, paddingBottom: 8 }}>
      <View style={{ flex: 1, gap: 10 }}>
        {khan !== 'tien' && (
          <Tang flex={khan === 'phat' ? 5 : 1.12} bare>
            {(W, H) => {
              const coChon = dsTuong.length > 1 && khan !== 'phat';
              const ctrl = (coChon ? CTRL_TOP : CTRL_TOP_KHAN) + PAD;
              const hS = Math.max(120, Math.min(H - ctrl, W * 1.2));
              const iw = hS * TOP.ratio;
              const left = (W - iw) / 2;
              const T = TOP_SKIN[tuong.id];
              const hx = left + T.halo.x * iw;
              const hy = T.halo.y * hS;
              const R = T.halo.r * hS;
              return (
                <>
                  <View style={{ width: W, height: hS, overflow: 'hidden' }}>
                    <Image source={T.img} style={{ position: 'absolute', left, top: 0, width: iw, height: hS }} />
                    {focused && (
                      <>
                        {tuong.haoQuang !== 'khong' && (
                          <>
                            <Glow x={hx} y={hy} r={R} color="#FFD27A" min={0.06} max={0.2} ms={2800} />
                            <Glow x={hx} y={hy} r={R * 1.12} color="#FFE7A8" min={0.0} max={0.14} ms={2800} phase={1400} />
                          </>
                        )}
                        {/* hào quang tượng Phật: tia sáng xếp vòng tròn, dài ngắn khác nhau, xoay chậm; cắt ngang vai để không đè lên thân tượng */}
                        {tuong.haoQuang === 'tia' && (
                          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: hy + R * 0.3, overflow: 'hidden' }}>
                            <Rays cx={hx} cy={hy} r0={R * 0.8} r1={R * 1.22} n={86} varied color="#FFF3C4" alpha={0.55} width={Math.max(1.5, R / 75)} spinMs={42000} pulseMs={1500} />
                            <Rays cx={hx} cy={hy} r0={R * 0.8} r1={R * 1.12} n={64} varied color="#FFE08A" alpha={0.5} width={Math.max(1.2, R / 95)} spinMs={30000} pulseMs={2100} phase={600} />
                          </View>
                        )}
                        {T.lamps.map((p, i) =>
                          T.lampSoft ? (
                            <LanternGlow key={i} x={left + p.x * iw} y={p.y * hS} r={T.lampR * hS} live={focused} delay={i * 350} />
                          ) : (
                            <View key={i} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
                              <Glow x={left + p.x * iw} y={p.y * hS} r={T.lampR * hS} color="#FFB347" min={0.12} max={0.42} ms={700 + i * 330} phase={i * 300} />
                              <Rays cx={left + p.x * iw} cy={p.y * hS} r0={T.lampR * hS * 0.45} r1={T.lampR * hS * 1.7} n={12} color="#FFE2A0" alpha={0.55} width={1.6} spinMs={16000 + i * 4000} pulseMs={650 + i * 250} phase={i * 200} />
                            </View>
                          ),
                        )}
                      </>
                    )}
                    {nen ? (
                      <Candles
                        nen={(T.nen ?? []).map((n) => ({ img: n.img, x: left + n.x * iw, y: n.y * hS, w: n.w * iw, h: n.h * hS, cap: n.cap * n.h * hS, wick: n.wick * n.h * hS }))}
                        h={T.flame * hS}
                        state={hT}
                        live={focused}
                        onPress={thapT}
                      />
                    ) : (
                      <Censer live={focused} smokeColor="#FFFFFF" smokeAlpha={0.4} state={hT} cx={left + T.censer.x * iw} cy={T.censer.y * hS} len={T.censer.len * hS} spread={T.censer.spread * hS} k={hS / 450} onPress={thapT} />
                    )}
                    {/* lần đầu vào Thờ phụng: hỏi đạo một lần (người mới mặc định Ngũ tự); đổi lại ở trang Tôn giáo */}
                    {!state.daChonDao && <ChonDao onChon={(d) => patch({ tonGiao: d, daChonDao: true })} />}
                  </View>
                  <View style={{ paddingHorizontal: PAD, paddingBottom: PAD }}>
                    <Text numberOfLines={1} style={{ textAlign: 'center', fontSize: 13, height: 18, lineHeight: 18, color: GOLD, marginTop: 4 }}>{tuong.niemHieu}</Text>
                    {coChon && (
                      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 6 }}>
                        {dsTuong.map((t) => {
                          const on = t.id === tuong.id;
                          return (
                            <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => patch({ banTho: chonTuong(bt, t) })} style={{ height: 34, paddingHorizontal: 18, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? ACCENT : 'transparent', borderWidth: 1, borderColor: ACCENT }}>
                              <Text style={{ fontSize: 14, fontWeight: '600', color: on ? '#2B1810' : ACCENT }}>{t.ten}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                    <Actions
                      thap={[{ cach: nen ? 'nen' : 'huong', onPress: thapT, burning: hT.phase === 'burning', ash: hT.phase === 'ash' }]}
                      khan={() => moKhan(khan === 'phat' ? null : 'phat')}
                      khanLabel={khan === 'phat' ? (cong ? 'Xong' : 'Xong khấn') : cong ? 'Cầu nguyện' : 'Khấn'}
                      khanPrimary={khan === 'phat'}
                    />
                  </View>
                </>
              );
            }}
          </Tang>
        )}

        {khan !== 'phat' && (
          <Tang flex={khan === 'tien' ? 5 : 1} bare>
            {(W, Hf) => {
              const B = { ...BOTTOM, ...BS };
              const chonBan = coChonDuoi ? <ChonBanDuoi ds={dsDuoi} chon={duoi} W={W} onChon={(b) => chonDuoi(b)} /> : null;
              if (rieng) {
                // Thần Tài / Ông Táo: cả bàn là một ảnh, đặt giữa trên nền gian thờ, đáy sát hàng nút như dải bàn gia tiên;
                // lớn hết mức còn chỗ (dưới hàng chọn bàn, không quá bề ngang)
                const RS = BAN_RIENG_SKIN[rieng];
                const yDay = Hf - (CTRL_BOT + PAD);
                const ih = Math.max(80, Math.min(yDay - 34, W * RS.ratio));
                const iw = ih / RS.ratio;
                const left = (W - iw) / 2;
                const top = yDay - ih;
                const nenPx = RS.censer.len * iw;
                return (
                  <>
                    <Image source={B.bg} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: W, height: Hf }} />
                    <Image
                      source={RS.img}
                      accessibilityLabel={rieng === 'than-tai' ? 'Bàn thờ Thần Tài, Thổ Địa' : 'Bàn thờ ông Táo'}
                      style={{ position: 'absolute', left, top, width: iw, height: ih }}
                    />
                    {/* đèn kính: quầng ấm thở chậm như đèn bàn gia tiên (cùng màu, nhịp, độ lớn quầng so với bàn); ảnh kín sau đèn nên vẽ đè lên */}
                    {focused &&
                      RS.lamps.map((p, i) => (
                        <SoftGlow key={i} x={left + p.x * iw} y={top + p.y * ih} r={RS.lampR * iw * 2.2} live={focused} color="#FFE3A8" edge="#FF9A50" alpha={0.45} ms={1700} delay={i * 650} min={0.55} />
                      ))}
                    {/* nén hương cỡ theo bát như các bàn khác (k: nén dài 61 điểm thì k = 1) */}
                    <Censer live={focused} smokeColor="#F4EBDD" smokeAlpha={0.24} state={hR} cx={left + RS.censer.x * iw} cy={top + RS.censer.y * ih} len={nenPx} spread={RS.censer.spread * iw} k={nenPx / 61} onPress={thapR} />
                    {chonBan}
                    <View style={{ position: 'absolute', left: PAD, right: PAD, bottom: PAD }}>
                      <Actions
                        thap={[{ cach: 'huong', onPress: thapR, burning: hR.phase === 'burning', ash: hR.phase === 'ash' }]}
                        khan={() => moKhan(khan === 'tien' ? null : 'tien')}
                        khanLabel={khan === 'tien' ? 'Xong khấn' : rieng === 'than-tai' ? 'Khấn Thần Tài' : 'Khấn ông Táo'}
                        khanPrimary={khan === 'tien'}
                      />
                    </View>
                  </>
                );
              }
              // có hàng chọn bàn ở trên thì nút "Tất cả ảnh / Chỉ ảnh giỗ" xuống dòng tên giỗ (ngày giỗ luôn có dòng này)
              const nutGioDuoi = coChonDuoi && gioList.length > 0;
              const NAME = gioMode || nutGioDuoi ? 24 : 0;
              const w = W;
              const hs = w * B.ratio;
              const k = W / 554;
              const sTop = Hf - (CTRL_BOT + PAD) - NAME - hs; // đỉnh dải bàn
              const edgeY = sTop + B.shelfY * hs; // mép sau mặt bàn
              const top0 = 34;
              const ph = 12 * k;
              let frames: ReactNode;
              /** lớp trên cùng, trên dải bàn và hương khói: tên ảnh đang chọn và các nút sửa (Khoa 30/11/2026) */
              let tren: ReactNode = null;
              if (gioMode) {
                const Hp = Math.max(60, Math.min(0.9 * ((W - 2 * PAD - 8 - 12 * (gioList.length - 1)) / gioList.length) / FR, edgeY - top0 - ph - 2));
                frames = (
                  <View style={{ position: 'absolute', left: 0, right: 0, top: edgeY - Hp - ph, flexDirection: 'row', justifyContent: 'center', gap: 12 }} pointerEvents="box-none">
                    {gioList.map((g) => (
                      <View key={g.anh.id} style={{ alignItems: 'center' }}>
                        <Frame w={Hp * FR} h={Hp} a={g.anh} giox />
                        <Plinth w={Hp * FR} h={ph} />
                      </View>
                    ))}
                  </View>
                );
              } else {
                const yTop = top0 + 2;
                const GAP = 10;
                const fw3 = (w - 2 * PAD - 2 * GAP) / 3; // đúng 3 ảnh vừa khung hình, vuốt ngang xem tiếp
                // ảnh thờ giữ cỡ như với dải bàn chuẩn (427/1280): dải cao hơn (Công giáo, hoa ly cao) chỉ che thêm phần thân ảnh, không che mặt
                const hs0 = w * BOTTOM.ratio;
                const sTop0 = Hf - (CTRL_BOT + PAD) - NAME - hs0;
                const fhMax = Math.max(50, Math.min(0.5 * Hf, sTop0 + 0.58 * hs0 - yTop));
                const fw = Math.min(fw3, fhMax * FR);
                const fh = fw / FR;
                const sidePad = Math.max(PAD, (w - 3 * fw - 2 * GAP) / 2);
                const si = selAnh ? bt.anhTho.findIndex((x) => x.id === selAnh.id) : -1;
                frames = (
                  <Animated.ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={fw + GAP}
                    decelerationRate="fast"
                    onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: cuonX } } }], { useNativeDriver: Platform.OS !== 'web' })}
                    scrollEventThrottle={16}
                    style={{ position: 'absolute', left: 0, right: 0, top: yTop, height: fh + 10 }}
                    contentContainerStyle={{ minWidth: w, justifyContent: 'center', alignItems: 'flex-start', gap: GAP, paddingHorizontal: sidePad }}
                  >
                    {bt.anhTho.map((a) => (
                      <Frame key={a.id} w={fw} h={fh} a={a} giox={laGio(a)} sel={a.id === sel} anTen={a.id === sel} onPress={() => setSel(a.id === sel ? null : a.id)} />
                    ))}
                  </Animated.ScrollView>
                );
                if (selAnh && si >= 0) {
                  // chưa chọn ảnh: tên nằm trong khung, dưới hương khói. Đang chọn: tên ảnh đó và các nút nằm trên hương khói cho dễ
                  // thấy, dễ bấm (nén hương không che nút, bấm nút không thắp nhầm hương); bỏ chọn là về như cũ
                  const hang = bt.anhTho.length * fw + (bt.anhTho.length - 1) * GAP;
                  const x0 = Math.max(sidePad, (w - hang) / 2) + si * (fw + GAP); // ít ảnh thì hàng ảnh nằm giữa
                  const vao = vaoLongAnh(fw, true, laGio(selAnh));
                  tren = (
                    <>
                      <Animated.View
                        pointerEvents="none"
                        style={{ position: 'absolute', left: x0 + vao, top: yTop, width: fw - 2 * vao, height: fh - vao, transform: [{ translateX: Animated.multiply(cuonX, -1) }] }}
                      >
                        <Text numberOfLines={1} style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, kieuTenAnh(fw)]}>
                          {selAnh.ten}
                        </Text>
                      </Animated.View>
                      <View style={{ position: 'absolute', left: 0, right: 0, top: yTop + fh + 12, alignItems: 'center', gap: 6 }} pointerEvents="box-none">
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
                          <Chip t="‹ Trước" off={si <= 0} on={() => move(selAnh.id, -1)} />
                          <Chip t="Sau ›" off={si >= bt.anhTho.length - 1} on={() => move(selAnh.id, 1)} />
                          <Chip t="Sửa" on={() => setModal('sua')} />
                          <Chip t="Xóa" on={() => xoa(selAnh)} />
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
                          <Chip t={anhUri(selAnh.tep) ? 'Thay hình' : 'Thêm hình'} on={() => thayHinh(selAnh)} />
                          {co && !!anhUri(selAnh.tep) && <Chip t={nutLamRo} on={() => moLamRo(selAnh.id, viecSel?.id)} />}
                        </View>
                      </View>
                    </>
                  );
                }
              }
              return (
                <>
                  {/* nền gian thờ phủ kín cả tầng */}
                  <Image source={B.bg} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: W, height: Hf }} />
                  {frames}
                  {/* đèn hoa sen: ảnh đã có quầng, app thêm quầng ấm thở chậm phía sau dải bàn (bông sen trong ảnh vẫn rõ nét) */}
                  {focused && B.lampStyle === 'sen' && (
                    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: sTop, width: w, height: hs }}>
                      {B.lamps.map((p, i) => (
                        <SoftGlow key={i} x={p.x * w} y={p.y * hs} r={B.lampR * w} live={focused} color="#FFE3A8" edge="#FF9A50" alpha={0.5} ms={1700} delay={i * 650} min={0.55} />
                      ))}
                    </View>
                  )}
                  {/* dải bàn (bát hương, đèn, hoa, mặt bàn) nằm trước ảnh thờ */}
                  <View style={{ position: 'absolute', left: 0, top: sTop, width: w, height: hs }} pointerEvents="box-none">
                    <Image source={B.strip} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: hs }} />
                    {focused &&
                      B.lampStyle === 'long-do' &&
                      B.lamps.map((p, i) => <LanternGlow key={i} x={p.x * w} y={p.y * hs} r={B.lampR * w} live={focused} delay={i * 350} />)}
                    {B.nen && (
                      <Candles
                        nen={B.nen.map((n) => ({ img: n.img, x: n.x * w, y: n.y * hs, w: n.w * w, h: n.h * hs, cap: n.cap * n.h * hs, wick: n.wick * n.h * hs }))}
                        h={(B.flame ?? 0.03) * w}
                        state={hBn}
                        live={focused}
                        onPress={thapBn}
                      />
                    )}
                    {B.censer && (
                      <Censer live={focused} smokeColor="#F4EBDD" smokeAlpha={0.24} state={hB} cx={B.censer.x * w} cy={B.censer.y * hs} len={B.censer.len * w} spread={B.censer.spread * w} k={k} onPress={thapBh} />
                    )}
                  </View>
                  {tren}
                  {NAME > 0 && (
                    <View style={{ position: 'absolute', left: PAD, right: PAD, top: sTop + hs, height: NAME, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                      <Text numberOfLines={1} style={{ color: GOLD, fontSize: 15, fontWeight: '700', flexShrink: 1 }}>Hôm nay giỗ {gioTen}</Text>
                      {nutGioDuoi && (
                        <Pressable accessibilityRole="button" onPress={() => setXemHet(!xemHet)} hitSlop={8}>
                          <Text style={{ color: '#B8A48C', fontSize: 12 }}>{gioMode ? 'Tất cả ảnh ›' : '‹ Chỉ ảnh giỗ'}</Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                  {/* "Thêm ảnh" ẩn trong menu, không để ô trống trên bàn thờ */}
                  <Pressable accessibilityRole="button" accessibilityLabel="Quản lý ảnh thờ" onPress={() => setMenu(!menu)} style={{ position: 'absolute', top: 6, left: 8, height: 28, paddingHorizontal: 8, justifyContent: 'center' }}>
                    <Text style={{ color: '#B8A48C', fontSize: 18, letterSpacing: 2 }}>···</Text>
                  </Pressable>
                  {menu && (
                    <View style={{ position: 'absolute', top: 34, left: 8, backgroundColor: 'rgba(25,14,8,0.96)', borderRadius: 10, borderWidth: 1, borderColor: EDGE, overflow: 'hidden' }}>
                      <Pressable accessibilityRole="button" onPress={them} style={{ paddingHorizontal: 16, height: 42, justifyContent: 'center' }}>
                        <Text style={{ color: '#F3E7D3', fontSize: 14 }}>Thêm ảnh thờ</Text>
                      </Pressable>
                    </View>
                  )}
                  {bt.anhTho.length === 0 && (
                    <Text style={{ position: 'absolute', left: 0, right: 0, top: 70, textAlign: 'center', color: '#B8A48C', fontSize: 13 }}>Chạm ··· ở góc trái để thêm ảnh thờ</Text>
                  )}
                  {chonBan}
                  {gioList.length > 0 && !nutGioDuoi && (
                    <Pressable accessibilityRole="button" onPress={() => setXemHet(!xemHet)} style={{ position: 'absolute', top: 6, right: 8, height: 28, justifyContent: 'center' }}>
                      <Text style={{ color: gioMode ? '#B8A48C' : GOLD, fontSize: 12 }}>{gioMode ? 'Tất cả ảnh ›' : '‹ Chỉ ảnh giỗ'}</Text>
                    </Pressable>
                  )}
                  <View style={{ position: 'absolute', left: PAD, right: PAD, bottom: PAD }}>
                    <Actions
                      thap={nutThapB}
                      khan={() => moKhan(khan === 'tien' ? null : 'tien')}
                      khanLabel={
                        khan === 'tien'
                          ? cong ? 'Xong' : 'Xong khấn'
                          : cong
                            ? gioDau ? `Cầu nguyện giỗ ${gioDau.anh.ten}` : 'Cầu cho ông bà'
                            : gioDau ? `Khấn giỗ ${gioDau.anh.ten}` : 'Khấn gia tiên'
                      }
                      khanPrimary={khan === 'tien' || !!gioDau}
                    />
                  </View>
                </>
              );
            }}
          </Tang>
        )}

        {khan && (
          <View style={{ flex: 5 }}>
            <KhanPanel doc={doc} onClose={() => moKhan(null)} />
          </View>
        )}
      </View>
      <ThemAnhModal
        open={modal !== null}
        init={modal === 'sua' ? selAnh : undefined}
        nhap={nhap}
        onClose={() => {
          setModal(null);
          setNhap(null);
          setLanHoi((n) => n + 1);
        }}
      />
      {co && (
        <LamRoAnh
          mo={!!anhLamRo}
          uri={anhLamRo ? anhUri(anhLamRo.tep) : null}
          anh={anhLamRo ? { id: anhLamRo.id, ten: anhLamRo.ten } : null}
          viecCo={lamRoCho?.viecId}
          veTrang={`/ban-tho?lamRo=${encodeURIComponent(lamRoCho?.anhId ?? '')}`}
          onDung={(uri) => {
            if (anhLamRo) void luuHinhMoi(anhLamRo, uri);
            dongLamRo();
          }}
          onDong={dongLamRo}
        />
      )}
      <SuaAnh nguon={suaCho?.uri ?? null} onHuy={() => setSuaCho(null)} onXong={(uri) => suaCho && void luuHinhMoi(suaCho.a, uri)} />
      <HoiNhacBan ban={hoiNhac} onDong={() => setHoiNhac(null)} />
    </Screen>
  );
}

/**
 * Hàng chọn bàn dưới (Gia tiên · Thần Tài · Ông Táo), giữa mép trên tầng dưới như nút Thích Ca / Quan Âm. Góc trái là nút ···
 * (quản lý ảnh thờ) nên chừa hai bên; chữ thu lại nếu máy hẹp.
 */
function ChonBanDuoi({ ds, chon, W, onChon }: { ds: { id: BanDuoi; ten: string }[]; chon: BanDuoi; W: number; onChon: (b: BanDuoi) => void }) {
  const PADH = 11;
  const GAP = 6;
  const em = ds.reduce((t, b) => t + emWidth(b.ten, true), 0);
  const fs = Math.min(13, (W - 2 * 46 - (ds.length - 1) * GAP - ds.length * 2 * PADH) / em);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 4, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: GAP }}>
      {ds.map((b) => {
        const on = b.id === chon;
        return (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={`Bàn ${b.ten}`}
            accessibilityState={{ selected: on }}
            aria-selected={on}
            onPress={() => onChon(b.id)}
            style={{ height: 28, paddingHorizontal: PADH, borderRadius: 999, justifyContent: 'center', backgroundColor: on ? ACCENT : 'rgba(25,14,8,0.55)', borderWidth: 1, borderColor: ACCENT }}
          >
            <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: fs, fontWeight: '600', color: on ? '#2B1810' : ACCENT }}>
              {b.ten}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
