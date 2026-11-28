import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { anhUri, luuAnh, xoaAnh } from '@/lib/anh';
import { AnhTho } from '@/lib/banTho';
import { Gio } from '@/lib/gio';
import { useStore } from '@/lib/store';
import { ACCENT, Btn, EDGE, GOLD } from './ui';

const IN = { backgroundColor: '#150E0B', color: '#F3E7D3', borderWidth: 1, borderColor: EDGE, borderRadius: 10, paddingHorizontal: 12, height: 44, fontSize: 16 } as const;
const Lb = ({ t }: { t: string }) => <Text style={{ color: '#B8A48C', fontSize: 13, marginBottom: -6 }}>{t}</Text>;

/**
 * Thêm hoặc sửa ảnh thờ. Ngày giỗ là bắt buộc và được lưu luôn vào mục Ngày giỗ
 * (nhắc nhở, văn khấn giỗ dùng chung dữ liệu này). Ảnh lưu trên máy.
 */
export function ThemAnhModal({ open, onClose, init }: { open: boolean; onClose: () => void; init?: AnhTho }) {
  const { state, patch } = useStore();
  const old = init?.gioId ? state.gio.find((g) => g.id === init.gioId) : undefined;
  const [moi, setMoi] = useState<string | null>(null);
  const [ten, setTen] = useState('');
  const [huy, setHuy] = useState('');
  const [sinh, setSinh] = useState('');
  const [d, setD] = useState('');
  const [m, setM] = useState('');
  const [mat, setMat] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setMoi(null);
    setBusy(false);
    setTen(init?.ten ?? '');
    setHuy(old?.tenDayDu ?? '');
    setSinh(old?.namSinh ? String(old.namSinh) : '');
    setD(old ? String(old.ngay) : '');
    setM(old ? String(old.thang) : '');
    setMat(old?.namMat ? String(old.namMat) : '');
  }, [open, init?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = moi ?? anhUri(init?.tep);
  const dn = parseInt(d, 10);
  const mn = parseInt(m, 10);
  const nowY = new Date().getFullYear();
  const nam = (s: string) => s === '' || (/^\d{4}$/.test(s) && +s >= 1800 && +s <= nowY);
  const thuTu = sinh === '' || mat === '' || +sinh < +mat;
  const ok = !busy && ten.trim().length > 0 && dn >= 1 && dn <= 30 && mn >= 1 && mn <= 12 && nam(sinh) && nam(mat) && thuTu;

  async function chon(camera: boolean) {
    try {
      if (camera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) {
          Alert.alert('Chưa cho dùng máy ảnh', 'Bạn có thể chọn ảnh từ thư viện thay thế.');
          return;
        }
      }
      const opts = { mediaTypes: ['images' as const], allowsEditing: true, aspect: [3, 4] as [number, number], quality: 0.7 };
      const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!r.canceled && r.assets[0]) setMoi(r.assets[0].uri);
    } catch {
      Alert.alert('Không lấy được ảnh', 'Bạn thử lại hoặc chọn ảnh khác.');
    }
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
        nhacTruoc: old?.nhacTruoc ?? true,
        nhacSang: old?.nhacSang ?? true,
        xung: old?.xung,
      };
      let gioId = old?.id;
      let gio: Gio[];
      if (old) {
        gio = state.gio.map((x) => (x.id === old.id ? { ...data, id: old.id } : x));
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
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
              </View>
            </View>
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
      </KeyboardAvoidingView>
    </Modal>
  );
}
