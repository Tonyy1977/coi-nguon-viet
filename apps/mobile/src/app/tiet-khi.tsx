import { jdFromSolar, tietKhiTrongNam } from '@chua/lunar';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { TrangCon } from '@/components/lich/TrangCon';
import { Card } from '@/components/ui';
import { Y_TIET_KHI, ngayNgan, tietHienTai } from '@/lib/lichThang';
import { light } from '@/lib/theme';
import { todaySolar } from '@/lib/time';

/**
 * 24 tiết khí trong năm (ô Tiết khí ở tab Lịch âm): ngày bắt đầu theo giờ Việt Nam, nghĩa của từng tiết, tiết đang là được tô.
 * Tính theo kinh độ Mặt Trời (packages/lunar), đã đối chiếu lịch 2026 in sẵn.
 */
export default function TietKhi() {
  const { nam } = useLocalSearchParams<{ nam?: string }>();
  const homNay = todaySolar();
  const [y, setY] = useState(() => (Number(nam) >= 1900 && Number(nam) <= 2100 ? Number(nam) : homNay.year));
  const ds = tietKhiTrongNam(y);
  const jdNay = jdFromSolar(homNay.day, homNay.month, homNay.year);
  const nay = tietHienTai(homNay);
  const jd = (d: { day: number; month: number; year: number }) => jdFromSolar(d.day, d.month, d.year);

  return (
    <TrangCon title="Tiết khí" sub="24 tiết trong năm, theo giờ Việt Nam.">
      <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Năm trước" disabled={y <= 1900} onPress={() => setY(y - 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Icon name="chevron" size={20} color={light.accent} />
          </View>
        </Pressable>
        <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', fontSize: 19, fontWeight: '700', color: light.ink }}>
          Năm {y}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Năm sau" disabled={y >= 2100} onPress={() => setY(y + 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron" size={20} color={light.accent} />
        </Pressable>
      </Card>

      {/* tiết đang là, ở trên cùng để khỏi phải cuộn tìm */}
      <View
        accessible
        accessibilityLabel={`Đang là tiết ${nay.ten}, ${Y_TIET_KHI[nay.ten]}, từ ${ngayNgan(nay.batDau)}. Tiết sau: ${nay.sau.ten}, ${ngayNgan(nay.sau.batDau)}`}
        style={{ marginTop: 10, padding: 16, borderRadius: 16, backgroundColor: '#2B2118' }}
      >
        <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: '#D4A647' }}>ĐANG LÀ TIẾT</Text>
        <Text style={{ fontFamily: 'serif', fontSize: 26, fontWeight: '600', color: '#EFE6D2', marginTop: 4 }}>{nay.ten}</Text>
        <Text style={{ fontSize: 15, color: '#EFE6D2', marginTop: 2 }}>
          {Y_TIET_KHI[nay.ten]} · từ {ngayNgan(nay.batDau, false)}
        </Text>
        <Text style={{ fontSize: 14, color: '#CFC3AC', marginTop: 2 }}>
          Tiết sau: {nay.sau.ten}, {ngayNgan(nay.sau.batDau, false)}
        </Text>
      </View>

      <View style={{ marginTop: 10, gap: 8 }}>
        {ds.map((t, i) => {
          // tiết đang là: hôm nay từ ngày tiết này bắt đầu tới trước ngày tiết sau (tiết cuối năm kéo tới hết năm)
          const sau = ds[i + 1]?.batDau;
          const dang = jdNay >= jd(t.batDau) && (sau ? jdNay < jd(sau) : homNay.year === y);
          return (
            <View
              key={t.index}
              accessible
              accessibilityLabel={`${dang ? 'Đang là tiết ' : ''}${t.ten}, ${Y_TIET_KHI[t.ten]}, bắt đầu ${ngayNgan(t.batDau)}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 14,
                borderRadius: 16,
                backgroundColor: dang ? '#F4EBD5' : light.card,
                borderWidth: 1,
                borderColor: dang ? '#E3CF9E' : light.hairline,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '600', color: light.ink }}>
                  {t.ten}
                  {dang ? <Text style={{ fontSize: 13, fontWeight: '600', color: light.accentText }}>{'  · đang là'}</Text> : null}
                </Text>
                <Text style={{ fontSize: 14, color: light.soft, marginTop: 2 }}>{Y_TIET_KHI[t.ten]}</Text>
              </View>
              <Text style={{ fontSize: 15, fontWeight: '600', color: light.accentText }}>{ngayNgan(t.batDau, false)}</Text>
            </View>
          );
        })}
      </View>
    </TrangCon>
  );
}
