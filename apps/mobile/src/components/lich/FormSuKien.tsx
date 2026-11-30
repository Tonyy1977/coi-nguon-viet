import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Body, Btn } from '@/components/ui';
import { useStore } from '@/lib/store';
import { type LoaiSuKien, type SuKien, soNgayThangDuong, tieuDeSuKien } from '@/lib/suKien';
import { light } from '@/lib/theme';
import { ChonChu, Chips, kieuForm as s } from './ChonSo';
import { KEO_CAT_BAN_PHIM } from '@/components/banPhim';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const ngayDen = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

const CHU: Record<LoaiSuKien, { ten: string; vd: string; ngay: string; nam: string; namGhiChu: string; truoc: string }> = {
  'sinh-nhat': { ten: 'Sinh nhật của ai', vd: 'Ví dụ: Má, Bé Na', ngay: 'Ngày sinh (dương lịch)', nam: 'Năm sinh', namGhiChu: 'Có năm thì app ghi tròn bao nhiêu tuổi.', truoc: 'Để kịp chuẩn bị quà.' },
  cuoi: { ten: 'Kỷ niệm cưới của ai', vd: 'Ví dụ: Ba mẹ, Vợ chồng mình', ngay: 'Ngày cưới (dương lịch)', nam: 'Năm cưới', namGhiChu: 'Có năm thì app ghi cưới được bao nhiêu năm.', truoc: 'Để kịp chuẩn bị.' },
  khac: { ten: 'Tên sự kiện', vd: 'Ví dụ: Ngày về nhà mới', ngay: 'Ngày', nam: 'Năm bắt đầu', namGhiChu: 'Có năm thì app đếm lần thứ mấy.', truoc: 'Để kịp chuẩn bị.' },
};
const LICH = [
  { key: 'duong' as const, ten: 'Dương lịch' },
  { key: 'am' as const, ten: 'Âm lịch' },
];

/** Form sinh nhật, kỷ niệm cưới, sự kiện khác (trong màn Thêm ngày nhắc, gio/them.tsx). Sinh nhật, cưới theo ngày dương. */
export function FormSuKien({ loai, existing }: { loai: LoaiSuKien; existing?: SuKien }) {
  const { addSuKien, updateSuKien, removeSuKien } = useStore();
  const c = CHU[loai];
  const [ten, setTen] = useState(existing?.ten ?? '');
  const [lich, setLich] = useState<'duong' | 'am'>(loai === 'khac' ? (existing?.lich ?? 'duong') : 'duong');
  const [ngay, setNgay] = useState(existing?.ngay ?? 1);
  const [thang, setThang] = useState(existing?.thang ?? 1);
  const [nam, setNam] = useState(existing?.nam ? String(existing.nam) : '');
  const [truoc, setTruoc] = useState(existing?.nhacTruoc ?? true);
  const [sang, setSang] = useState(existing?.nhacSang ?? true);

  const toiDa = lich === 'am' ? 30 : soNgayThangDuong(thang);
  // đổi sang tháng ít ngày hơn (31/1 → tháng 2) thì lùi về ngày cuối tháng
  const ngayDung = Math.min(ngay, toiDa);
  const thisYear = new Date().getFullYear();
  const namNum = nam.trim() === '' ? undefined : Number(nam);
  const namOk = namNum === undefined || (Number.isInteger(namNum) && namNum >= 1900 && namNum <= thisYear);
  const canSave = ten.trim().length > 0 && namOk;

  function save() {
    const data = { loai, ten: ten.trim(), lich, ngay: ngayDung, thang, nam: namNum, nhacTruoc: truoc, nhacSang: sang };
    if (existing) updateSuKien(existing.id, data);
    else addSuKien(data);
    router.back();
  }

  function confirmDelete() {
    if (!existing) return;
    Alert.alert('Xóa ngày nhắc này?', `${tieuDeSuKien(existing)} sẽ không còn được nhắc.`, [
      { text: 'Không xóa', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => {
          removeSuKien(existing.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <>
      <ScrollView style={{ marginTop: 8 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode={KEO_CAT_BAN_PHIM}>
        <Text style={[s.label, { marginTop: 6 }]}>{c.ten}</Text>
        <TextInput
          value={ten}
          onChangeText={setTen}
          placeholder={c.vd}
          placeholderTextColor="#9C8E78"
          maxLength={40}
          accessibilityLabel={c.ten}
          style={s.input}
        />

        {loai === 'khac' && (
          <>
            <Text style={[s.label, { marginTop: 14 }]}>Tính theo</Text>
            <ChonChu ds={LICH} value={lich} onPick={setLich} nhan="Tính theo lịch" />
          </>
        )}

        <Text style={[s.label, { marginTop: 14 }]}>{loai === 'khac' ? `Ngày (${lich === 'am' ? 'âm lịch' : 'dương lịch'})` : c.ngay}</Text>
        <Chips values={ngayDen(toiDa)} value={ngayDung} onPick={setNgay} label={`Ngày ${lich === 'am' ? 'âm' : 'dương'} lịch`} />
        <Chips values={MONTHS} value={thang} onPick={setThang} label={`Tháng ${lich === 'am' ? 'âm' : 'dương'} lịch`} fmt={(n) => `Tháng ${n}`} />

        <Text style={[s.label, { marginTop: 14 }]}>
          {c.nam} <Text style={{ fontWeight: '400', color: light.soft }}>(không bắt buộc)</Text>
        </Text>
        <TextInput
          value={nam}
          onChangeText={(t) => setNam(t.replace(/[^0-9]/g, '').slice(0, 4))}
          placeholder="Ví dụ: 1965"
          placeholderTextColor="#9C8E78"
          keyboardType="number-pad"
          accessibilityLabel={c.nam}
          style={[s.input, !namOk && { borderColor: light.danger }]}
        />
        <Text style={{ fontSize: 12, lineHeight: 17, color: namOk ? light.soft : light.danger, marginTop: 6 }}>
          {namOk ? `${c.namGhiChu} Không nhớ năm thì bỏ trống.` : `Năm phải từ 1900 đến ${thisYear}.`}
        </Text>

        {[
          { t: 'Nhắc trước 1 tuần', sub: c.truoc, v: truoc, set: setTruoc },
          { t: 'Nhắc sáng hôm đó', sub: 'Thông báo lúc 7:00 sáng.', v: sang, set: setSang },
        ].map((r) => (
          <View key={r.t} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: light.ink }}>{r.t}</Text>
              <Text style={{ fontSize: 13, color: light.soft, marginTop: 2 }}>{r.sub}</Text>
            </View>
            <Switch accessibilityLabel={r.t} value={r.v} onValueChange={r.set} trackColor={{ true: light.accent, false: '#CDBF9F' }} thumbColor="#FFFDF7" />
          </View>
        ))}
        {lich === 'am' ? (
          <Body style={{ marginTop: 8, fontSize: 12 }}>Mỗi năm app tự đổi sang ngày dương lịch để nhắc.</Body>
        ) : (
          ngayDung === 29 && thang === 2 && <Body style={{ marginTop: 8, fontSize: 12 }}>Năm không có 29/2 thì app nhắc vào 28/2.</Body>
        )}
      </ScrollView>

      <View style={{ gap: 6, marginTop: 8 }}>
        <Btn title="Lưu" disabled={!canSave} onPress={save} />
        {existing ? (
          <Btn title="Xóa ngày nhắc này" variant="ghost" fg={light.danger} onPress={confirmDelete} style={{ minHeight: 44 }} />
        ) : (
          <Btn title="Hủy" variant="ghost" onPress={() => router.back()} style={{ minHeight: 44 }} />
        )}
      </View>
    </>
  );
}
