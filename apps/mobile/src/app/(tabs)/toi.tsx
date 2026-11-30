import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { CaiAppDong } from '@/components/CaiApp';
import { Body, Btn, Card, H1, Screen } from '@/components/ui';
import { TEMPLES } from '@/lib/mock';
import { NHOM_TUOI } from '@/lib/hoSo';
import { askPermission, ghiChuNhac, rescheduleAll, trangThaiNhac, type TrangThaiNhac, xoaHetNhac } from '@/lib/notify';
import { NotifPrefs, useStore } from '@/lib/store';
import { XUNG_HO, light } from '@/lib/theme';

const ROWS: { key: keyof NotifPrefs; title: string }[] = [
  { key: 'mung1Ram', title: 'Mùng 1 và Rằm' },
  { key: 'ngayVia', title: 'Ngày vía và lễ lớn' },
  { key: 'tungToi', title: 'Tụng kinh buổi tối' },
  { key: 'chua', title: 'Thông báo từ chùa đã kết nối' },
];
/** Công giáo: lễ theo lịch Công giáo (ngayLe.ts), không có mùng 1, Rằm. */
const ROWS_CONG: { key: keyof NotifPrefs; title: string }[] = [{ key: 'ngayVia', title: 'Ngày lễ lớn' }, ...ROWS.slice(2)];
/** Nhắc của bàn Thần Tài, Ông Táo (mặc định tắt, hỏi khi mở bàn lần đầu). Công giáo không có hai bàn này nên không hiện. */
const ROWS_BAN: { key: keyof NotifPrefs; title: string }[] = [
  { key: 'thanTai', title: 'Cúng Thần Tài (mùng 2, 16, vía Thần Tài)' },
  { key: 'ongTao', title: 'Cúng ông Táo (23 tháng Chạp)' },
];

export default function Toi() {
  const { state, patch, toggleMute, reset, displayName } = useStore();
  const p = state.profile;
  const followed = TEMPLES.filter((t) => state.follows.includes(t.id));
  // bản web: dặn cách nhận nhắc nếu máy này chưa nhận được (iPhone phải mở từ icon ngoài màn hình chính)
  const ghiChu = ghiChuNhac();
  // màn đầu không còn bước thông báo: máy chưa cho phép thì có nút bật ở đây (ngoài lần hỏi khi có ngày giỗ đầu tiên)
  const [quyen, setQuyen] = useState<TrangThaiNhac | null>(null);
  useEffect(() => {
    trangThaiNhac()
      .then(setQuyen)
      .catch(() => {});
  }, []);
  const batNhac = () => {
    // gọi xin quyền ngay trong lúc bấm (Safari chỉ hỏi khi do người dùng bấm)
    askPermission()
      .then((ok) => {
        setQuyen(ok ? 'granted' : 'denied');
        if (ok) rescheduleAll(state).catch(() => 0);
      })
      .catch(() => {});
  };
  const tuoi = NHOM_TUOI.find((x) => x.key === p.nhomTuoi)?.label;

  function confirmDelete() {
    Alert.alert(
      'Xóa tài khoản và dữ liệu?',
      'Hình đại diện, chùa đã kết nối và ngày giỗ trên máy này sẽ bị xóa. Không thể khôi phục.',
      [
        { text: 'Không xóa', style: 'cancel' },
        {
          text: 'Xóa hết',
          style: 'destructive',
          onPress: () => {
            // bỏ hết nhắc đã đặt (bản web: máy chủ nhắc xóa lịch của máy này), không còn nhắc giỗ của dữ liệu đã xóa
            xoaHetNhac().catch(() => {});
            reset();
            router.replace('/onboarding');
          },
        },
      ],
    );
  }

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <H1>Tôi</H1>
        <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: light.circle,
              alignItems: 'center',
              justifyContent: 'flex-end',
              overflow: 'hidden',
            }}
          >
            {p.xungHo && <Avatar xungHo={p.xungHo} size={58} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: light.ink }}>{displayName}</Text>
            <Body>{[XUNG_HO.find((x) => x.key === p.xungHo)?.label, tuoi && (p.nhomTuoi === '65+' ? tuoi : `${tuoi} tuổi`)].filter(Boolean).join(' · ')}</Body>
          </View>
          <Btn
            title="Đổi"
            variant="outline"
            bg={light.fieldBorder}
            fg={light.ink}
            style={{ minHeight: 44 }}
            onPress={() => router.push('/onboarding')}
          />
        </Card>

        <Text style={{ marginTop: 20, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>
          THÔNG BÁO
        </Text>
        {(state.tonGiao === 'cong' ? ROWS_CONG : [...ROWS.slice(0, 2), ...ROWS_BAN, ...ROWS.slice(2)]).map((r) => (
          <View
            key={r.key}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 10,
              borderBottomWidth: 1,
              borderBottomColor: light.hairline,
            }}
          >
            <Text style={{ flex: 1, fontSize: 15, color: light.ink }}>{r.title}</Text>
            <Switch
              accessibilityLabel={r.title}
              value={state.notif[r.key]}
              onValueChange={(v) => patch({ notif: { ...state.notif, [r.key]: v } })}
              trackColor={{ true: light.accent, false: '#CDBF9F' }}
              thumbColor="#FFFDF7"
            />
          </View>
        ))}
        {ghiChu && <Text style={{ marginTop: 8, fontSize: 12, lineHeight: 18, color: light.soft }}>{ghiChu}</Text>}
        {quyen === 'chua' && (
          <Btn title="Bật thông báo trên máy này" variant="outline" bg={light.accent} fg={light.accentText} style={{ marginTop: 10, minHeight: 46 }} onPress={batNhac} />
        )}

        {followed.length > 0 && (
          <>
            <Text style={{ marginTop: 20, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>
              CHUÔNG THÔNG BÁO TỪNG CHÙA
            </Text>
            {followed.map((t) => (
              <View
                key={t.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: light.hairline,
                }}
              >
                <Text style={{ flex: 1, fontSize: 15, color: light.ink }}>{t.name}</Text>
                <Switch
                  accessibilityLabel={`Chuông ${t.name}`}
                  value={!state.muted.includes(t.id)}
                  onValueChange={() => toggleMute(t.id)}
                  trackColor={{ true: light.accent, false: '#CDBF9F' }}
                  thumbColor="#FFFDF7"
                />
              </View>
            ))}
          </>
        )}

        {/* bản web: thêm vào màn hình chính (app điện thoại không hiện) */}
        <CaiAppDong />

        <Btn
          title="Xóa tài khoản và dữ liệu"
          variant="ghost"
          fg={light.danger}
          style={{ marginTop: 24 }}
          onPress={confirmDelete}
        />
        <Text style={{ marginTop: 4, fontSize: 11, color: light.soft, textAlign: 'center' }}>
          Bản thử với dữ liệu mẫu. Dữ liệu chỉ lưu trên máy này.
        </Text>
      </ScrollView>
    </Screen>
  );
}
