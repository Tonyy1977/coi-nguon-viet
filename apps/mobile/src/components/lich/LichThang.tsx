import type { SolarDate } from '@chua/lunar';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Card } from '@/components/ui';
import { THU_NGAN, cungNgay, oLichThang, tenThu } from '@/lib/lichThang';
import { light } from '@/lib/theme';

const NEN_HOM_NAY = '#E9D4A0';
const NEN_MUNG1_RAM = '#F4EBD5';
const CHU_CHU_NHAT = '#AE5A2E';
const CHAM_GIA_DINH = '#AE5A2E';

/**
 * Lịch tháng (phác hoạ của Khoa 29/11/2026): số dương to, số âm nhỏ bên dưới (mùng 1 ghi kèm tháng "1/10"), Chủ nhật màu gạch,
 * mùng 1 và Rằm nền vàng nhạt, hôm nay nền vàng đậm, ngày đang chọn viền vàng. Chấm dưới số: vàng là ngày lễ, nâu đỏ là giỗ /
 * sự kiện gia đình. Chạm ngày thì thẻ ngày phía trên đổi theo.
 */
export function LichThang({ thang, nam, chon, homNay, le, giaDinh, onChon, onDoiThang }: {
  thang: number;
  nam: number;
  chon: SolarDate;
  homNay: SolarDate;
  /** ngày có lễ (theo tôn giáo) → tên lễ */
  le: Map<number, string[]>;
  /** ngày có giỗ / sự kiện → tên */
  giaDinh: Map<number, string[]>;
  onChon: (d: SolarDate) => void;
  onDoiThang: (buoc: 1 | -1) => void;
}) {
  const tuan = oLichThang(thang, nam);
  return (
    <Card style={{ marginTop: 12, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Tháng trước" onPress={() => onDoiThang(-1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Icon name="chevron" size={20} color={light.accent} />
          </View>
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={{ fontSize: 20, fontWeight: '700', color: light.ink }}>
          Tháng {thang}, {nam}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Tháng sau" onPress={() => onDoiThang(1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron" size={20} color={light.accent} />
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', marginTop: 4 }}>
        {THU_NGAN.map((t) => (
          <Text key={t} maxFontSizeMultiplier={1.2} style={{ flex: 1, textAlign: 'center', fontSize: 14, color: light.soft, paddingVertical: 6 }}>
            {t}
          </Text>
        ))}
      </View>

      {tuan.map((hang, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {hang.map((o, j) => {
            if (!o) return <View key={j} style={{ flex: 1, height: 60 }} />;
            const homNayO = cungNgay(o.solar, homNay);
            const dangChon = cungNgay(o.solar, chon);
            const tenLe = le.get(o.solar.day) ?? [];
            const tenGd = giaDinh.get(o.solar.day) ?? [];
            const nhan = [
              `${tenThu(o.solar)} ${o.solar.day} tháng ${o.solar.month}`,
              `${o.lunar.day} tháng ${o.lunar.month}${o.lunar.leap ? ' nhuận' : ''} âm lịch`,
              homNayO ? 'hôm nay' : '',
              ...tenLe,
              ...tenGd,
            ].filter(Boolean).join(', ');
            return (
              <Pressable
                key={j}
                accessibilityRole="button"
                accessibilityLabel={nhan}
                accessibilityState={{ selected: dangChon }}
                aria-selected={dangChon}
                onPress={() => onChon(o.solar)}
                style={{
                  flex: 1,
                  height: 60,
                  margin: 1.5,
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: homNayO ? NEN_HOM_NAY : o.mung1 || o.ram ? NEN_MUNG1_RAM : 'transparent',
                  borderWidth: dangChon && !homNayO ? 1.5 : 0,
                  borderColor: light.accent,
                }}
              >
                <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 20, fontWeight: '600', color: o.chuNhat || homNayO ? CHU_CHU_NHAT : light.ink }}>
                  {o.solar.day}
                </Text>
                <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 12, color: light.soft, marginTop: 1 }}>{o.chuAm}</Text>
                {(tenLe.length > 0 || tenGd.length > 0) && (
                  <View style={{ position: 'absolute', bottom: 4, flexDirection: 'row', gap: 3 }}>
                    {tenLe.length > 0 && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: light.accent }} />}
                    {tenGd.length > 0 && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: CHAM_GIA_DINH }} />}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </Card>
  );
}
