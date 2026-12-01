import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, Switch, Text, View, type ViewInstance } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { useBanPhimChe } from '@/components/banPhim';
import { CaiAppDong } from '@/components/CaiApp';
import { MoiTaoHoSo, type MauMoi } from '@/components/taiKhoan/MoiTaoHoSo';
import { Body, Btn, Card, H1, Screen } from '@/components/ui';
import { TEMPLES } from '@/lib/mock';
import { NHOM_TUOI } from '@/lib/hoSo';
import { SO_LUOT_MIEN_PHI } from '@/lib/lamRo/thuan';
import { askPermission, ghiChuNhac, rescheduleAll, trangThaiNhac, type TrangThaiNhac, xoaHetNhac } from '@/lib/notify';
import { NotifPrefs, useStore } from '@/lib/store';
import { dangXuat, xoaTaiKhoanMayChu } from '@/lib/taiKhoan/dangNhap';
import { useTaiKhoan } from '@/lib/taiKhoan/TaiKhoan';
import { moTaNguoi } from '@/lib/taiKhoan/thuan';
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

/** Màu hộp tạo hồ sơ trên nền sáng của mục Tôi. */
const MAU_TOI: MauMoi = { chu: light.ink, phu: light.soft, nhan: light.accentText, chuNhan: '#FFFDF7', vien: light.accent, nenO: light.field, chuO: light.ink, loi: light.danger };

export default function Toi() {
  const { state, patch, toggleMute, reset, displayName } = useStore();
  const { co, nguoi, tinhHinh } = useTaiKhoan();
  const [moHoSo, setMoHoSo] = useState(false);
  // hộp Tạo hồ sơ có ô email / mã: bàn phím không che ô đang gõ
  const khungHoSo = useRef<ViewInstance>(null);
  const cheHoSo = useBanPhimChe(khungHoSo, moHoSo);
  const [dangXoa, setDangXoa] = useState(false);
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

  function xoaTrenMay() {
    // bỏ hết nhắc đã đặt (bản web: máy chủ nhắc xóa lịch của máy này), không còn nhắc giỗ của dữ liệu đã xóa
    xoaHetNhac().catch(() => {});
    reset();
    router.replace('/onboarding');
  }

  function confirmDelete() {
    Alert.alert(
      'Xóa tài khoản và dữ liệu?',
      nguoi
        ? 'Hồ sơ trên máy chủ (cả lượt làm rõ ảnh, ảnh đang chờ làm rõ) và hình đại diện, chùa đã kết nối, ngày giỗ trên máy này sẽ bị xóa. Không thể khôi phục.'
        : 'Hình đại diện, chùa đã kết nối và ngày giỗ trên máy này sẽ bị xóa. Không thể khôi phục.',
      [
        { text: 'Không xóa', style: 'cancel' },
        {
          text: 'Xóa hết',
          style: 'destructive',
          onPress: () => {
            if (!nguoi) return xoaTrenMay();
            // có hồ sơ: xóa trên máy chủ trước; chưa xóa được thì giữ nguyên dữ liệu trên máy, báo để thử lại
            setDangXoa(true);
            xoaTaiKhoanMayChu()
              .then(xoaTrenMay)
              .catch(() => {
                setDangXoa(false);
                Alert.alert('Chưa xóa được', 'Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại. Dữ liệu vẫn còn nguyên.');
              });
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

        {/* Hồ sơ (tài khoản): chỉ dùng cho Làm rõ ảnh (AI). Chưa cấu hình máy chủ thì không hiện. */}
        {co && (
          <>
            <Text style={{ marginTop: 20, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>HỒ SƠ</Text>
            {nguoi ? (
              <Card style={{ marginTop: 8, gap: 6 }}>
                <Text style={{ fontSize: 15, color: light.ink }}>Đã tạo hồ sơ: {moTaNguoi(nguoi)}</Text>
                {tinhHinh && (
                  <Body>
                    Sửa ảnh bằng AI: còn {tinhHinh.con_lai}/{tinhHinh.tong} lượt miễn phí. Làm sáng ảnh: không giới hạn.
                  </Body>
                )}
                <Btn
                  title="Đăng xuất"
                  variant="outline"
                  bg={light.fieldBorder}
                  fg={light.ink}
                  style={{ marginTop: 6, minHeight: 44 }}
                  onPress={() => void dangXuat().catch(() => {})}
                />
              </Card>
            ) : (
              <>
                <Body style={{ marginTop: 6 }}>
                  Tạo hồ sơ để làm rõ ảnh thờ: làm sáng không giới hạn, sửa bằng AI {SO_LUOT_MIEN_PHI} ảnh miễn phí.
                </Body>
                <Btn title="Tạo hồ sơ" variant="outline" bg={light.accent} fg={light.accentText} style={{ marginTop: 10, minHeight: 46 }} onPress={() => setMoHoSo(true)} />
              </>
            )}
          </>
        )}

        {/* bản web: thêm vào màn hình chính (app điện thoại không hiện) */}
        <CaiAppDong />

        <Btn
          title={dangXoa ? 'Đang xóa…' : 'Xóa tài khoản và dữ liệu'}
          variant="ghost"
          fg={light.danger}
          disabled={dangXoa}
          style={{ marginTop: 24 }}
          onPress={confirmDelete}
        />
        <Text style={{ marginTop: 4, fontSize: 11, color: light.soft, textAlign: 'center' }}>
          {nguoi
            ? 'Hồ sơ (tên, giới tính, nhóm tuổi, tôn giáo) lưu trên máy chủ. Ảnh thờ, ngày giỗ, địa chỉ chỉ lưu trên máy này.'
            : 'Bản thử với dữ liệu mẫu. Dữ liệu chỉ lưu trên máy này.'}
        </Text>
      </ScrollView>
      <Modal visible={moHoSo && !nguoi} transparent animationType="slide" onRequestClose={() => setMoHoSo(false)}>
        <View ref={khungHoSo} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)', paddingBottom: cheHoSo }}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: '92%', flexGrow: 0, backgroundColor: light.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}
            contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
          >
            <MoiTaoHoSo
              mau={MAU_TOI}
              tieuDe="Tạo hồ sơ"
              loiMoi={`Làm sáng ảnh thờ không giới hạn, sửa bằng AI ${SO_LUOT_MIEN_PHI} ảnh miễn phí. Những gì bạn đã nhập trên máy được dùng luôn, không phải gõ lại.`}
              veTrang="/toi"
              onXong={() => setMoHoSo(false)}
              onDeSau={() => setMoHoSo(false)}
            />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}
