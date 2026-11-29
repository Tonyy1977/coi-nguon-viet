import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Body, Btn, Card, H1, Screen } from '@/components/ui';
import { sapXepGio } from '@/lib/gio';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';
import { todaySolar } from '@/lib/time';
import { tenBaiKhan, vanKhanCuaDao } from '@/lib/vankhan';

export default function VanKhanLibrary() {
  const { state } = useStore();
  const dao = state.tonGiao ?? 'khong';
  const cong = dao === 'cong';
  const gio = sapXepGio(state.gio, todaySolar());
  const g = state.giaChu;
  const filled = g.hoTen.trim() && g.diaChi.trim();

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={() => router.back()}
        style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}
      >
        <Icon name="back" size={24} color={light.ink} />
      </Pressable>
      <H1>{tenBaiKhan(dao)}</H1>
      <Body style={{ marginTop: 4 }}>
        {cong ? 'Mở lên là có sẵn ngày hôm nay. Không phải sửa gì, chỉ việc đọc.' : 'Mở lên là có sẵn ngày âm lịch, năm và tên của bạn. Không phải sửa gì, chỉ việc đọc.'}
      </Body>

      <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ paddingBottom: 12, gap: 10 }}>
        <Card>
          <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>GIA CHỦ</Text>
          <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink, marginTop: 4 }}>{g.hoTen.trim() || 'Chưa điền họ tên'}</Text>
          <Body>{g.diaChi.trim() || 'Chưa điền địa chỉ'}</Body>
          <Btn
            title={filled ? 'Sửa thông tin' : 'Điền thông tin gia chủ'}
            variant={filled ? 'outline' : 'solid'}
            style={{ marginTop: 10, minHeight: 46 }}
            onPress={() => router.push('/van-khan/gia-chu')}
          />
        </Card>

        {vanKhanCuaDao(dao).filter((v) => v.id !== 'gio').map((v) => (
          <Pressable key={v.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/van-khan/[id]', params: { id: v.id } })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{v.title}</Text>
                <Body>{v.sub}</Body>
              </View>
            </Card>
          </Pressable>
        ))}

        <Text style={{ marginTop: 6, fontSize: 14, fontWeight: '600', color: light.ink }}>Bài của tôi</Text>
        {state.vanKhanRieng.map((r) => (
          <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/van-khan/[id]', params: { id: 'rieng', rieng: r.id } })}>
            <Card>
              <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{r.title}</Text>
              <Body>{r.body.replace(/\s+/g, ' ').slice(0, 60)}…</Body>
            </Card>
          </Pressable>
        ))}
        <Btn title="+ Soạn bài mới" variant="outline" style={{ minHeight: 46 }} onPress={() => router.push('/van-khan/soan')} />

        <Text style={{ marginTop: 6, fontSize: 14, fontWeight: '600', color: light.ink }}>Ngày giỗ</Text>
        {gio.length === 0 ? (
          <Body>Chưa có ngày giỗ nào. Thêm ngày giỗ trong tab Lịch, rồi mở văn khấn từ đó.</Body>
        ) : (
          gio.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/van-khan/[id]', params: { id: 'gio', gio: x.id } })}>
              <Card>
                <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{cong ? 'Cầu nguyện giỗ' : 'Văn khấn giỗ'} {x.ten}</Text>
                <Body>
                  {x.ngay} tháng {x.thang} âm lịch
                </Body>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
