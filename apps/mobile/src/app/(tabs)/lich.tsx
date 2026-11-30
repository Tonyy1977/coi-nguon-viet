import type { SolarDate } from '@chua/lunar';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, Text, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { LichThang } from '@/components/lich/LichThang';
import { TheNgay } from '@/components/lich/TheNgay';
import { Body, Btn, Card, H1, Label, Screen } from '@/components/ui';
import { daysBetween, fmtSolar } from '@/lib/gio';
import { doiThang, giaDinhTrongThang, ngayNgan, soNgayTrongThang, tenThu } from '@/lib/lichThang';
import { leSapToi, leTrongNgay } from '@/lib/ngayLe';
import { useStore } from '@/lib/store';
import { type MucGiaDinh, sapXepGiaDinh } from '@/lib/suKien';
import { emWidth } from '@/lib/textFit';
import { light } from '@/lib/theme';
import { todaySolar } from '@/lib/time';
import { tenBaiKhan } from '@/lib/vankhan';

const SO_LE_GON = 4;
const iso = (d: SolarDate) => `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
const conLaiChu = (n: number) => (n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : `${n} ngày`);
const conLaiDong = (n: number) => (n === 0 ? 'Hôm nay' : n === 1 ? 'Ngày mai' : `Còn ${n} ngày`);

/**
 * Tab Lịch âm theo phác hoạ của Khoa (chốt 29/11/2026): thẻ ngày kiểu lịch bloc, lịch tháng (chạm ngày thì thẻ đổi theo), 4 ô
 * Đổi ngày · Giờ đẹp · Văn khấn · Tiết khí (Công giáo không có Giờ đẹp), ngày lễ sắp tới theo tôn giáo có đếm ngược, rồi ngày giỗ
 * và sự kiện gia đình. Bỏ nút Văn khấn ở góc trên vì đã có ô Văn khấn.
 */
export default function Lich() {
  const { state } = useStore();
  const tonGiao = state.tonGiao ?? 'khong';
  // Công giáo gọi là "Lời nguyện", còn lại là "Văn khấn"
  const bai = tenBaiKhan(tonGiao);
  const homNay = todaySolar();
  const { width } = useWindowDimensions();
  const [chon, setChon] = useState(homNay);
  const [xem, setXem] = useState({ thang: homNay.month, nam: homNay.year });
  const [mo, setMo] = useState(false);
  const cuon = useRef<ScrollViewInstance>(null);
  // vị trí mục Ngày giỗ & sự kiện gia đình trong trang, để nút "Ngày giỗ & kỷ niệm" trên đầu cuộn tới
  const yGiaDinh = useRef(0);

  const leThang = useMemo(() => {
    const m = new Map<number, string[]>();
    for (let day = 1; day <= soNgayTrongThang(xem.thang, xem.nam); day += 1) {
      const ds = leTrongNgay({ day, month: xem.thang, year: xem.nam }, tonGiao);
      if (ds.length > 0) m.set(day, ds.map((l) => l.ten));
    }
    return m;
  }, [xem.thang, xem.nam, tonGiao]);
  const gdThang = useMemo(() => giaDinhTrongThang(state.gio, state.suKien, xem.thang, xem.nam), [state.gio, state.suKien, xem.thang, xem.nam]);
  const suKienChon = [
    ...leTrongNgay(chon, tonGiao).map((l) => l.ten),
    ...(giaDinhTrongThang(state.gio, state.suKien, chon.month, chon.year).get(chon.day) ?? []),
  ];

  const xemNgay = (d: SolarDate, lenDau = false) => {
    setChon(d);
    setXem({ thang: d.month, nam: d.year });
    if (lenDau) cuon.current?.scrollTo({ y: 0, animated: true });
  };

  // Ngày lễ sắp tới theo tôn giáo, 90 ngày (lễ Công giáo có lúc thưa)
  const le = leSapToi(homNay, 90, tonGiao).flatMap((n) => n.le.map((l) => ({ n, l })));
  const leHien = mo ? le : le.slice(0, SO_LE_GON);
  const giaDinh = sapXepGiaDinh(state.gio, state.suKien, homNay);
  const toi = giaDinh[0];

  const oChucNang: { ten: string; icon: IconName; onPress: () => void }[] = [
    { ten: 'Đổi ngày', icon: 'calendar', onPress: () => router.push('/doi-ngay') },
    ...(tonGiao === 'cong' ? [] : [{ ten: 'Giờ đẹp', icon: 'clock' as const, onPress: () => router.push({ pathname: '/gio-dep', params: { ngay: iso(chon) } }) }]),
    { ten: bai, icon: 'book-open', onPress: () => router.push('/van-khan') },
    { ten: 'Tiết khí', icon: 'sun', onPress: () => router.push({ pathname: '/tiet-khi', params: { nam: String(chon.year) } }) },
  ];
  // nút "Ngày giỗ & kỷ niệm" cạnh tiêu đề: chữ nhỏ lại cho vừa khi máy hẹp (tiêu đề serif 26)
  const nutGioFs = Math.min(15, (width - 32 - 12 - 26 * emWidth('Lịch âm', true) - 2 * 14 - 6) / emWidth('Ngày giỗ & kỷ niệm', true));
  // chữ ô nhỏ lại cho vừa khi máy hẹp (4 ô trên máy 320)
  const oW = (width - 32 - 10 * (oChucNang.length - 1)) / oChucNang.length;
  const oFs = Math.min(15, (oW - 10) / Math.max(...oChucNang.map((o) => emWidth(o.ten))));

  return (
    <Screen tab>
      <ScrollView ref={cuon} contentContainerStyle={{ paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <H1>Lịch âm</H1>
          {/* đi tắt xuống mục Ngày giỗ & sự kiện gia đình ở cuối trang (Khoa 30/11/2026) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ngày giỗ và kỷ niệm: tới danh sách ở cuối trang"
            onPress={() => cuon.current?.scrollTo({ y: Math.max(0, yGiaDinh.current - 8), animated: true })}
            style={({ pressed }) => ({
              minHeight: 40,
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor: light.accent,
              justifyContent: 'center',
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: nutGioFs, fontWeight: '600', color: light.accentText }}>
              Ngày giỗ & kỷ niệm
            </Text>
          </Pressable>
        </View>

        <TheNgay ngay={chon} homNay={homNay} suKien={suKienChon} onHomNay={() => xemNgay(homNay)} />

        <LichThang
          thang={xem.thang}
          nam={xem.nam}
          chon={chon}
          homNay={homNay}
          le={leThang}
          giaDinh={gdThang}
          onChon={setChon}
          onDoiThang={(b) => setXem(doiThang(xem.thang, xem.nam, b))}
        />

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {oChucNang.map((o) => (
            <Pressable
              key={o.ten}
              accessibilityRole="button"
              accessibilityLabel={o.ten}
              onPress={o.onPress}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 84,
                borderRadius: 16,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: light.card,
                borderWidth: 1,
                borderColor: light.hairline,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Icon name={o.icon} size={26} color={light.accent} />
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={{ fontSize: oFs, color: light.ink }}>
                {o.ten}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={{ marginTop: 20, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>NGÀY LỄ SẮP TỚI</Text>
        <View style={{ marginTop: 8, gap: 8 }}>
          {leHien.map(({ n, l }) => {
            const con = daysBetween(homNay, n.solar);
            const amThem = l.amLich && !l.hangThang ? ` · ${n.lunar.day}/${n.lunar.month} âm lịch` : '';
            return (
              <Pressable
                key={`${iso(n.solar)}-${l.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${l.ten}, ${tenThu(n.solar)} ${fmtSolar(n.solar)}${amThem}, ${conLaiDong(con)}. Xem trên lịch`}
                onPress={() => xemNgay(n.solar, true)}
              >
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{l.ten}</Text>
                    <Body>
                      {ngayNgan(n.solar)}
                      {amThem}
                    </Body>
                  </View>
                  <Text style={{ fontSize: 17, fontWeight: '600', color: light.accentText }}>{conLaiChu(con)}</Text>
                </Card>
              </Pressable>
            );
          })}
          {le.length === 0 && <Body>Không có ngày lễ nào trong 3 tháng tới.</Body>}
        </View>
        {le.length > SO_LE_GON && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: mo }}
            onPress={() => setMo(!mo)}
            style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: light.accentText }}>{mo ? 'Thu gọn' : `Xem thêm ${le.length - SO_LE_GON} ngày lễ`}</Text>
          </Pressable>
        )}

        <View onLayout={(e) => (yGiaDinh.current = e.nativeEvent.layout.y)}>
        <Text accessibilityRole="header" style={{ marginTop: 14, fontSize: 20, fontFamily: 'serif', fontWeight: '600', color: light.ink }}>
          Ngày giỗ & sự kiện gia đình
        </Text>
        <Body>Chỉ mình bạn thấy. Nhắc trước 1 tuần và sáng hôm đó.</Body>

        {toi && (
          <View style={{ marginTop: 12, padding: 18, borderRadius: 18, backgroundColor: '#2B2118' }}>
            <Label color="#D4A647">SẮP TỚI</Label>
            <Text style={{ fontFamily: 'serif', fontSize: 26, fontWeight: '600', color: '#EFE6D2', marginTop: 4 }}>{toi.tieuDe}</Text>
            <Text style={{ fontSize: 15, color: '#EFE6D2', marginTop: 4 }}>{toi.dongNgay}</Text>
            <Text style={{ fontSize: 14, color: '#CFC3AC', marginTop: 2 }}>
              {tenThu(toi.toi.solar)}, {fmtSolar(toi.toi.solar)} · {conLaiDong(toi.toi.conLai)}
            </Text>
          </View>
        )}

        <View style={{ marginTop: 12, gap: 8 }}>
          {giaDinh.map((m) => (
            <MucGd key={m.id} m={m} bai={bai} />
          ))}
          {giaDinh.length === 0 && <Body>Chưa có ngày nào. Thêm ngày giỗ, sinh nhật, kỷ niệm cưới để app nhắc bạn mỗi năm.</Body>}
        </View>

        <Btn title="+ Thêm ngày nhắc" style={{ marginTop: 14 }} onPress={() => router.push('/gio/them')} />
        </View>
      </ScrollView>
    </Screen>
  );
}

/** Một dòng giỗ / sự kiện: giỗ có nút Văn khấn; bấm bút để sửa. */
function MucGd({ m, bai }: { m: MucGiaDinh; bai: string }) {
  return (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{m.tieuDe}</Text>
        <Text style={{ fontSize: 13, color: light.soft, marginTop: 2 }}>{m.dongNgay}</Text>
        <Text style={{ fontSize: 13, color: light.accentText, marginTop: 2, fontWeight: '500' }}>
          {fmtSolar(m.toi.solar)} · {m.toi.conLai === 0 ? 'hôm nay' : `còn ${m.toi.conLai} ngày`}
        </Text>
      </View>
      {m.kieu === 'gio' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${bai} giỗ ${m.gio.ten}`}
          onPress={() => router.push({ pathname: '/van-khan/[id]', params: { id: 'gio', gio: m.gio.id } })}
          style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: light.accentText }}>{bai}</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sửa ${m.tieuDe}`}
        onPress={() => router.push({ pathname: '/gio/them', params: { id: m.id } })}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="edit" size={20} color={light.soft} />
      </Pressable>
    </Card>
  );
}
