import { useRef, useState } from 'react';
import { Alert, Image, Modal, ScrollView, Text, TextInput, View, type ViewInstance } from 'react-native';
import { useBanPhimChe } from '@/components/banPhim';
import { Pressable } from '@/components/Pressable';
import { anhUri, luuAnh, xoaAnh } from '@/lib/anh';
import { AnhTho, gioChuaCoAnh } from '@/lib/banTho';
import { Gio } from '@/lib/gio';
import { anhThanhChuoi, luuNhap, type NhapThemAnh } from '@/lib/nhapAnh';
import { useStore } from '@/lib/store';
import { useTaiKhoan } from '@/lib/taiKhoan/TaiKhoan';
import { LamRoAnh } from './LamRoAnh';
import { layAnh } from './layAnh';
import { SuaAnh } from './SuaAnh';
import { ACCENT, Btn, EDGE, GOLD } from './ui';

const IN = { backgroundColor: '#150E0B', color: '#F3E7D3', borderWidth: 1, borderColor: EDGE, borderRadius: 10, paddingHorizontal: 12, height: 44, fontSize: 16 } as const;
const Lb = ({ t }: { t: string }) => <Text style={{ color: '#B8A48C', fontSize: 13, marginBottom: -6 }}>{t}</Text>;

/**
 * Thêm hoặc sửa ảnh thờ. Ngày giỗ là bắt buộc và được lưu luôn vào mục Ngày giỗ
 * (nhắc nhở, văn khấn giỗ dùng chung dữ liệu này). Ảnh lưu trên máy.
 * Người đã có trong mục Ngày giỗ (nhập ở đó trước) thì chọn tên là điền sẵn, ảnh gắn vào đúng ngày giỗ đó, không tạo trùng.
 * Có ảnh thì có nút Làm rõ ảnh (làm sáng / sửa bằng AI, khi đã cấu hình máy chủ). `nhap`: bản web quay về sau đăng nhập Apple / Google, mở lại
 * hộp với đúng những gì đang nhập dở (nhapAnh.ts).
 */
export function ThemAnhModal({ open, onClose, init, nhap }: { open: boolean; onClose: () => void; init?: AnhTho; nhap?: NhapThemAnh | null }) {
  const { state, patch } = useStore();
  const { co } = useTaiKhoan();
  /** đang mở màn Làm rõ ảnh (AI) */
  const [lamRo, setLamRo] = useState(false);
  const old = init?.gioId ? state.gio.find((g) => g.id === init.gioId) : undefined;
  /** Ngày giỗ có sẵn vừa chọn để điền (ảnh chưa gắn ngày giỗ nào) */
  const [gioChon, setGioChon] = useState<string | null>(null);
  const lienKet = old ?? (gioChon ? state.gio.find((g) => g.id === gioChon) : undefined);
  const goiY = old ? [] : gioChuaCoAnh(state.banTho.anhTho, state.gio);
  const khung = useRef<ViewInstance>(null);
  const che = useBanPhimChe(khung, open);
  const [moi, setMoi] = useState<string | null>(null);
  const [ten, setTen] = useState('');
  const [huy, setHuy] = useState('');
  const [sinh, setSinh] = useState('');
  const [d, setD] = useState('');
  const [m, setM] = useState('');
  const [mat, setMat] = useState('');
  const [busy, setBusy] = useState(false);
  /** ảnh đang mở ở màn Chỉnh ảnh thờ (vừa chọn / chụp, hoặc chỉnh lại ảnh đang có) */
  const [sua, setSua] = useState<string | null>(null);
  // mỗi lần mở (hay đổi sang sửa ảnh khác): điền lại từ đầu. Đặt lại ngay khi vẽ chứ không trong effect, khỏi vẽ hai lần
  // (react.dev: "Adjusting some state when a prop changes")
  const lanMo = open ? `mo:${init?.id ?? ''}:${nhap?.luc ?? ''}` : '';
  const [daMo, setDaMo] = useState('');
  if (lanMo !== daMo) {
    setDaMo(lanMo);
    if (open) {
      setBusy(false);
      setSua(null);
      if (nhap) {
        // quay về sau đăng nhập (bản web): đúng những gì đang nhập dở, rồi làm tiếp Làm rõ ảnh
        setMoi(nhap.anh);
        setGioChon(nhap.gioChon);
        setTen(nhap.ten);
        setHuy(nhap.huy);
        setSinh(nhap.sinh);
        setD(nhap.d);
        setM(nhap.m);
        setMat(nhap.mat);
        setLamRo(nhap.lamRo);
      } else {
        setMoi(null);
        setGioChon(null);
        setLamRo(false);
        setTen(init?.ten ?? '');
        setHuy(old?.tenDayDu ?? '');
        setSinh(old?.namSinh ? String(old.namSinh) : '');
        setD(old ? String(old.ngay) : '');
        setM(old ? String(old.thang) : '');
        setMat(old?.namMat ? String(old.namMat) : '');
      }
    }
  }

  const preview = moi ?? anhUri(init?.tep);
  const dn = parseInt(d, 10);
  const mn = parseInt(m, 10);
  const nowY = new Date().getFullYear();
  const nam = (s: string) => s === '' || (/^\d{4}$/.test(s) && +s >= 1800 && +s <= nowY);
  const thuTu = sinh === '' || mat === '' || +sinh < +mat;
  const ok = !busy && ten.trim().length > 0 && dn >= 1 && dn <= 30 && mn >= 1 && mn <= 12 && nam(sinh) && nam(mat) && thuTu;

  /** Chọn một người đã có ở Ngày giỗ: điền hết các ô từ đó; chọn lại lần nữa là bỏ chọn, xoá các ô vừa điền. */
  function layTuGio(g: Gio) {
    const bo = gioChon === g.id;
    setGioChon(bo ? null : g.id);
    setTen(bo ? '' : g.ten);
    setHuy(bo ? '' : (g.tenDayDu ?? ''));
    setSinh(!bo && g.namSinh ? String(g.namSinh) : '');
    setD(bo ? '' : String(g.ngay));
    setM(bo ? '' : String(g.thang));
    setMat(!bo && g.namMat ? String(g.namMat) : '');
  }

  /** Bản web, đăng nhập Apple / Google là rời trang: cất những gì đang nhập (cả ảnh vừa chọn) để quay về mở lại. */
  async function catNhap() {
    luuNhap({ anhId: init?.id, ten, huy, sinh, d, m, mat, gioChon, anh: moi ? await anhThanhChuoi(moi) : null, lamRo: true });
  }

  async function chon(camera: boolean) {
    const uri = await layAnh(camera);
    if (uri) setSua(uri); // chọn xong là qua chỉnh ảnh (cắt 3:4, xoay, nghiêng) rồi mới dùng
  }

  async function save() {
    if (!ok) return;
    setBusy(true);
    try {
      const aid = init?.id ?? `a${Date.now()}`;
      let tep = init?.tep;
      if (moi) {
        const t = await luuAnh(moi, aid);
        xoaAnh(init?.tep);
        tep = t;
      }
      const data: Omit<Gio, 'id'> = {
        ten: ten.trim(),
        ngay: dn,
        thang: mn,
        namMat: mat ? +mat : undefined,
        namSinh: sinh ? +sinh : undefined,
        tenDayDu: huy.trim() || undefined,
        nhacTruoc: lienKet?.nhacTruoc ?? true,
        nhacSang: lienKet?.nhacSang ?? true,
        xung: lienKet?.xung,
      };
      // ảnh đã gắn ngày giỗ, hay vừa chọn người có sẵn ở Ngày giỗ: sửa ngày giỗ đó; không thì thêm ngày giỗ mới
      let gioId = lienKet?.id;
      let gio: Gio[];
      if (lienKet) {
        gio = state.gio.map((x) => (x.id === lienKet.id ? { ...data, id: lienKet.id } : x));
      } else {
        gioId = `g${Date.now()}${state.gio.length}`;
        gio = [...state.gio, { ...data, id: gioId }];
      }
      const item: AnhTho = { id: aid, ten: ten.trim(), tep, gioId };
      const anhTho = init ? state.banTho.anhTho.map((x) => (x.id === init.id ? item : x)) : [...state.banTho.anhTho, item];
      patch({ gio, banTho: { ...state.banTho, anhTho } });
      onClose();
    } catch {
      setBusy(false);
      Alert.alert('Chưa lưu được ảnh', 'Bạn thử chọn lại ảnh.');
    }
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      {/* bàn phím mở: chừa đáy đúng phần bị che, hộp nằm ngay trên bàn phím (iOS, Android, web) */}
      <View ref={khung} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)', paddingBottom: che }}>
        <View style={{ maxHeight: '92%', backgroundColor: '#201510', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1.5, borderColor: EDGE }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}>
            <Text style={{ color: GOLD, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{init ? 'Sửa ảnh thờ' : 'Thêm ảnh thờ'}</Text>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 90, height: 120, borderRadius: 6, backgroundColor: '#150E0B', borderWidth: 2, borderColor: ACCENT, borderStyle: preview ? 'solid' : 'dashed', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {preview ? <Image source={{ uri: preview }} style={{ width: '100%', height: '100%' }} /> : <Text style={{ color: ACCENT, fontSize: 13, textAlign: 'center' }}>Chưa có ảnh</Text>}
              </View>
              <View style={{ flex: 1, gap: 8 }}>
                <Btn title="Chọn từ thư viện" onPress={() => chon(false)} />
                <Btn title="Chụp ảnh" onPress={() => chon(true)} />
                {preview && <Btn title="Chỉnh ảnh" onPress={() => setSua(preview)} />}
                {preview && co && <Btn title="Làm rõ ảnh" onPress={() => setLamRo(true)} />}
              </View>
            </View>
            {goiY.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={{ color: '#B8A48C', fontSize: 13 }}>Đã nhập ở Ngày giỗ? Chọn tên để tự điền:</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {goiY.map((g) => {
                    const on = gioChon === g.id;
                    return (
                      <Pressable
                        key={g.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Lấy thông tin giỗ ${g.ten}`}
                        accessibilityState={{ selected: on }}
                        onPress={() => layTuGio(g)}
                        style={{ minHeight: 38, paddingHorizontal: 12, borderRadius: 19, justifyContent: 'center', backgroundColor: on ? GOLD : '#150E0B', borderWidth: 1.5, borderColor: on ? GOLD : ACCENT }}
                      >
                        <Text style={{ color: on ? '#2B1810' : '#F3E7D3', fontSize: 15, fontWeight: on ? '700' : '500' }}>
                          {g.ten} <Text style={{ fontWeight: '400', color: on ? '#2B1810' : '#B8A48C' }}>· giỗ {g.ngay}/{g.thang}</Text>
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {gioChon && <Text style={{ color: GOLD, fontSize: 12 }}>Ảnh sẽ gắn vào ngày giỗ này, không tạo thêm ngày giỗ mới.</Text>}
              </View>
            )}
            <Lb t="Tên gọi (bắt buộc)" />
            <TextInput value={ten} onChangeText={setTen} maxLength={30} placeholder="vd: Ông nội, Bà ngoại" placeholderTextColor="#8A7A66" style={IN} />
            <Lb t="Tên húy (họ tên đầy đủ), nếu có" />
            <TextInput value={huy} onChangeText={setHuy} maxLength={60} placeholder="vd: Nguyễn Văn An" placeholderTextColor="#8A7A66" style={IN} />
            <Lb t="Năm sinh, nếu có" />
            <TextInput value={sinh} onChangeText={setSinh} keyboardType="number-pad" maxLength={4} placeholder="vd: 1938" placeholderTextColor="#8A7A66" style={IN} />
            <Lb t="Ngày giỗ (âm lịch, bắt buộc)" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TextInput value={d} onChangeText={setD} keyboardType="number-pad" maxLength={2} placeholder="Ngày" placeholderTextColor="#8A7A66" style={[IN, { flex: 1, minWidth: 0 }]} />
              <TextInput value={m} onChangeText={setM} keyboardType="number-pad" maxLength={2} placeholder="Tháng" placeholderTextColor="#8A7A66" style={[IN, { flex: 1, minWidth: 0 }]} />
              <TextInput value={mat} onChangeText={setMat} keyboardType="number-pad" maxLength={4} placeholder="Năm mất" placeholderTextColor="#8A7A66" style={[IN, { flex: 1.3, minWidth: 0 }]} />
            </View>
            <Text style={{ color: '#8A7A66', fontSize: 12 }}>Ngày giỗ này cũng được lưu vào mục Ngày giỗ để nhắc và điền văn khấn.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn title="Hủy" onPress={onClose} />
              <Btn title="Lưu" onPress={() => void save()} primary dim={!ok} />
            </View>
          </ScrollView>
        </View>
      </View>
      <SuaAnh
        nguon={sua}
        onHuy={() => setSua(null)}
        onXong={(uri) => {
          setMoi(uri);
          setSua(null);
        }}
      />
      {co && (
        <LamRoAnh
          mo={open && lamRo}
          uri={preview}
          // ảnh thờ đã lưu và chưa chọn ảnh khác: việc gắn với ảnh đó (đóng màn vẫn theo dõi được ở bàn thờ)
          anh={init && !moi ? { id: init.id, ten: init.ten } : null}
          veTrang="/ban-tho?nhapAnh=1"
          truocKhiRoiTrang={catNhap}
          onDung={(uri) => {
            setMoi(uri);
            setLamRo(false);
          }}
          onDong={() => setLamRo(false)}
        />
      )}
    </Modal>
  );
}
