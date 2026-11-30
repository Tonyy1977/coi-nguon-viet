import { CHI, type SolarDate, addDays, canChiNgay, gioHoangDao, solarToLunar } from '@chua/lunar';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { TrangCon } from '@/components/lich/TrangCon';
import { Body, Card } from '@/components/ui';
import { fmtSolar } from '@/lib/gio';
import { cungNgay, tenThu } from '@/lib/lichThang';
import { light } from '@/lib/theme';
import { todaySolar } from '@/lib/time';

/** Giờ của canh thứ i (0 = Tý 23:00–1:00) */
const khungGio = (i: number) => `${(i * 2 + 23) % 24}:00–${(i * 2 + 1) % 24}:00`;
const docNgay = (s?: string): SolarDate | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  return m ? { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) } : null;
};

function OGio({ i, sang }: { i: number; sang: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`Giờ ${CHI[i]}, ${khungGio(i)}${sang ? ', giờ hoàng đạo' : ''}`}
      style={{ width: '48%', minHeight: 56, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: sang ? '#F4EBD5' : 'transparent', borderWidth: 1, borderColor: sang ? '#E3CF9E' : light.hairline }}
    >
      <Text style={{ fontSize: 17, fontWeight: '600', color: sang ? light.accentText : light.soft }}>Giờ {CHI[i]}</Text>
      <Text style={{ fontSize: 14, color: light.soft, marginTop: 1 }}>{khungGio(i)}</Text>
    </View>
  );
}

/**
 * Giờ đẹp (giờ hoàng đạo) của một ngày, mở từ ô Giờ đẹp ở tab Lịch âm với ngày đang chọn trên lịch. Theo chi của ngày (lịch truyền
 * thống), để tham khảo. Công giáo không có ô này (Khoa chốt 29/11/2026).
 */
export default function GioDep() {
  const { ngay } = useLocalSearchParams<{ ngay?: string }>();
  const homNay = todaySolar();
  const [d, setD] = useState<SolarDate>(() => docNgay(ngay) ?? homNay);
  const am = solarToLunar(d.day, d.month, d.year);
  const tot = gioHoangDao(d);
  const khac = CHI.map((_, i) => i).filter((i) => !tot.includes(i));

  return (
    <TrangCon title="Giờ đẹp" sub="Giờ hoàng đạo theo lịch truyền thống, để tham khảo.">
      <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ngày trước" onPress={() => setD(addDays(d, -1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Icon name="chevron" size={20} color={light.accent} />
          </View>
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: '700', color: light.ink, textAlign: 'center' }}>
            {cungNgay(d, homNay) ? 'Hôm nay, ' : ''}
            {tenThu(d)}, {fmtSolar(d)}
          </Text>
          <Text style={{ fontSize: 14, color: light.soft, marginTop: 2, textAlign: 'center' }}>
            {am.day}/{am.month}
            {am.leap ? ' nhuận' : ''} âm lịch · ngày {canChiNgay(d)}
          </Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Ngày sau" onPress={() => setD(addDays(d, 1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron" size={20} color={light.accent} />
        </Pressable>
      </Card>

      <Text style={{ marginTop: 18, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>GIỜ HOÀNG ĐẠO (GIỜ TỐT)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 8 }}>
        {tot.map((i) => (
          <OGio key={i} i={i} sang />
        ))}
      </View>
      <Text style={{ marginTop: 18, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>CÁC GIỜ CÒN LẠI</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 8 }}>
        {khac.map((i) => (
          <OGio key={i} i={i} sang={false} />
        ))}
      </View>
      <Body style={{ marginTop: 14, fontSize: 12 }}>Giờ tính theo đồng hồ trên máy. Giờ Tý bắt đầu từ 23:00 hôm trước.</Body>
    </TrangCon>
  );
}
