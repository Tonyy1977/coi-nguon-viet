import { type SolarDate, canChiYear, solarToLunar } from '@chua/lunar';
import { Pressable, Text, View } from 'react-native';
import { Card } from '@/components/ui';
import { caDaoCuaNgay, cungNgay, tenThu, tenTietKhi } from '@/lib/lichThang';
import { light } from '@/lib/theme';

/**
 * Thẻ ngày kiểu lịch bloc trên cùng tab Lịch âm (phác hoạ của Khoa 29/11/2026): thứ, số dương to, ngày âm, năm can chi, tiết khí,
 * lễ / giỗ trong ngày, câu ca dao của ngày. Chạm một ngày trên lịch tháng thì thẻ đổi sang ngày đó, có nút Hôm nay để về.
 */
export function TheNgay({ ngay, homNay, suKien, onHomNay }: { ngay: SolarDate; homNay: SolarDate; suKien: string[]; onHomNay: () => void }) {
  const am = solarToLunar(ngay.day, ngay.month, ngay.year);
  const laHomNay = cungNgay(ngay, homNay);
  const dong1 = `${tenThu(ngay)} · tháng ${ngay.month}/${ngay.year}`.toUpperCase();
  const dongAm = `Ngày ${am.day} tháng ${am.month}${am.leap ? ' nhuận' : ''} âm lịch`;
  return (
    <Card style={{ marginTop: 12, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18, alignItems: 'center' }}>
      {/* nút Hôm nay nằm ngang số ngày to, bên phải (chỗ trống), không đè dòng thứ / tháng */}
      {!laHomNay && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Về ngày hôm nay"
          hitSlop={8}
          onPress={onHomNay}
          style={{ position: 'absolute', top: 57, right: 12, minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: light.accent, justifyContent: 'center', zIndex: 1 }}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: light.accentText }}>Hôm nay</Text>
        </Pressable>
      )}
      <View accessible accessibilityLabel={`${laHomNay ? 'Hôm nay, ' : ''}${tenThu(ngay)} ${ngay.day} tháng ${ngay.month} năm ${ngay.year}. ${dongAm}, năm ${canChiYear(am.year)}, tiết ${tenTietKhi(ngay)}.${suKien.length ? ` ${suKien.join(', ')}.` : ''}`} style={{ alignItems: 'center', alignSelf: 'stretch' }}>
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 13, fontWeight: '600', letterSpacing: 0.6, color: light.soft }}>{dong1}</Text>
        <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 64, lineHeight: 74, fontWeight: '700', color: light.accent, marginTop: 2 }}>{ngay.day}</Text>
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 21, fontWeight: '700', color: light.ink, textAlign: 'center' }}>{dongAm}</Text>
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 16, color: light.soft, marginTop: 4, textAlign: 'center' }}>
          Năm {canChiYear(am.year)} · Tiết {tenTietKhi(ngay)}
        </Text>
        {suKien.length > 0 && (
          <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 15, fontWeight: '600', color: light.accentText, marginTop: 8, textAlign: 'center' }}>
            {suKien.join(' · ')}
          </Text>
        )}
      </View>
      <View style={{ alignSelf: 'stretch', height: 1, backgroundColor: light.hairline, marginTop: 14, marginBottom: 12 }} />
      <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 16, lineHeight: 24, fontStyle: 'italic', color: light.soft, textAlign: 'center' }}>
        {caDaoCuaNgay(ngay)}
      </Text>
    </Card>
  );
}
