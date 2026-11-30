import { ScrollView, Text, View } from 'react-native';
import { ThongBaoRow, TrangPhuHeader, coiCard } from '@/components/home/parts';
import { Screen } from '@/components/ui';
import { useStore } from '@/lib/store';
import { thongBaoLucNay } from '@/lib/thongBao';
import { light } from '@/lib/theme';

export default function ThongBaoScreen() {
  const { state } = useStore();
  const list = thongBaoLucNay(state.follows);
  return (
    <Screen>
      <TrangPhuHeader title="Thông báo" sub="Từ chùa đã kết nối, dòng họ và cộng đồng" />
      <ScrollView contentContainerStyle={{ paddingTop: 14, paddingBottom: 16 }}>
        <View style={[coiCard, { paddingHorizontal: 12 }]}>
          {list.map((tb, i) => (
            <ThongBaoRow key={tb.id} tb={tb} first={i === 0} showWhen />
          ))}
        </View>
        <Text style={{ fontSize: 11, color: light.soft, marginTop: 12 }}>
          Thông báo ở đây là dữ liệu mẫu. Bài của các chùa bạn đã kết nối cũng hiện ở đây.
        </Text>
      </ScrollView>
    </Screen>
  );
}
