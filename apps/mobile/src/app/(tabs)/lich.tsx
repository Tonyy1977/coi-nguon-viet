import { upcomingObservances } from '@chua/lunar';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { DoiNgay } from '@/components/lich/DoiNgay';
import { Body, Btn, Card, H1, Label, Screen } from '@/components/ui';
import { fmtSolar, sapXepGio, thuTrongTuan } from '@/lib/gio';
import { useStore } from '@/lib/store';
import { todaySolar } from '@/lib/time';
import { light } from '@/lib/theme';
import { tenBaiKhan } from '@/lib/vankhan';

export default function Lich() {
  const { state } = useStore();
  // Công giáo gọi là "Lời nguyện", còn lại là "Văn khấn"
  const bai = tenBaiKhan(state.tonGiao ?? 'khong');
  const today = todaySolar();
  const gio = sapXepGio(state.gio, today);
  const next = gio[0];
  const [open, setOpen] = useState(false);
  // Mỗi mục là một ngày lễ cụ thể. Gọn: 3 mục đầu. Mở rộng: cả 60 ngày tới.
  const all = upcomingObservances(today, 60).flatMap((o) => o.observances.map((ob) => ({ o, ob })));
  const SHOWN = 3;
  const items = open ? all : all.slice(0, SHOWN);
  const hidden = all.length - SHOWN;

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={{ paddingBottom: 12 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <H1>Lịch âm</H1>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mở ${bai.toLowerCase()}`}
            onPress={() => router.push('/van-khan')}
            style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: light.accent, justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: light.accentText }}>{bai}</Text>
          </Pressable>
        </View>

        <DoiNgay />

        <Text style={{ marginTop: 18, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>
          NGÀY LỄ SẮP TỚI
        </Text>
        <View style={{ marginTop: 8, gap: 8 }}>
          {items.map(({ o, ob }) => (
            <Card key={`${o.solar.month}-${o.solar.day}-${ob.id}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: light.ink }}>
                  {ob.kind === 'monthly' ? `${ob.nameVi} tháng ${o.lunar.month}` : ob.nameVi}
                </Text>
                <Body>
                  {thuTrongTuan(o.solar)}, {fmtSolar(o.solar)} · {o.lunar.day}/{o.lunar.month} âm lịch
                </Body>
              </View>
            </Card>
          ))}
        </View>
        {hidden > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)}
            style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: light.accentText }}>
              {open ? 'Thu gọn' : `Xem thêm ${hidden} ngày lễ`}
            </Text>
          </Pressable>
        )}

        <Text style={{ marginTop: 10, fontSize: 18, fontFamily: 'serif', fontWeight: '600', color: light.ink }}>Ngày giỗ</Text>
        <Body>Chỉ mình bạn thấy. Nhắc trước 1 tuần và sáng hôm đó.</Body>

        {next && (
          <View style={{ marginTop: 12, padding: 18, borderRadius: 18, backgroundColor: '#2B2118' }}>
            <Label color="#D4A647">SẮP TỚI</Label>
            <Text style={{ fontFamily: 'serif', fontSize: 26, fontWeight: '600', color: '#EFE6D2', marginTop: 4 }}>
              Giỗ {next.ten}
            </Text>
            <Text style={{ fontSize: 15, color: '#EFE6D2', marginTop: 4 }}>
              {next.ngay} tháng {next.thang} âm lịch · {thuTrongTuan(next.toi.solar)}, {fmtSolar(next.toi.solar)}
            </Text>
            <Text style={{ fontSize: 14, color: '#CFC3AC', marginTop: 2 }}>
              {next.toi.conLai === 0 ? 'Hôm nay' : `Còn ${next.toi.conLai} ngày`}
              {next.toi.lanThu ? ` · giỗ lần thứ ${next.toi.lanThu}` : ''}
            </Text>
          </View>
        )}

        <View style={{ marginTop: 12, gap: 8 }}>
          {gio.map((g) => (
            <Card key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{g.ten}</Text>
                <Text style={{ fontSize: 13, color: light.soft, marginTop: 2 }}>
                  {g.ngay} tháng {g.thang} âm lịch{g.toi.lanThu ? ` · lần thứ ${g.toi.lanThu}` : ''}
                </Text>
                <Text style={{ fontSize: 13, color: light.accentText, marginTop: 2, fontWeight: '500' }}>
                  {fmtSolar(g.toi.solar)} · còn {g.toi.conLai} ngày
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${bai} giỗ ${g.ten}`}
                onPress={() => router.push({ pathname: '/van-khan/[id]', params: { id: 'gio', gio: g.id } })}
                style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: light.accentText }}>{bai}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Sửa ${g.ten}`}
                onPress={() => router.push({ pathname: '/gio/them', params: { id: g.id } })}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="edit" size={20} color={light.soft} />
              </Pressable>
            </Card>
          ))}
          {gio.length === 0 && <Body>Chưa có ngày giỗ nào. Thêm để app nhắc bạn mỗi năm.</Body>}
        </View>

        <Btn title="Thêm ngày giỗ" style={{ marginTop: 14 }} onPress={() => router.push('/gio/them')} />
      </ScrollView>
    </Screen>
  );
}
