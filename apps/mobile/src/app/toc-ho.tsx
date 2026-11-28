import { ScrollView, View } from 'react-native';
import { SapCo, ThongBaoRow, TrangPhuHeader, coiCard } from '@/components/home/parts';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/ui';
import { THONG_BAO_MAU } from '@/lib/thongBao';
import { coi } from '@/lib/theme';

export default function TocHo() {
  const tb = THONG_BAO_MAU.filter((t) => t.loai === 'toc-ho');
  return (
    <Screen>
      <TrangPhuHeader title="Tộc họ" sub="Kết nối dòng họ" />
      <ScrollView contentContainerStyle={{ paddingTop: 14, paddingBottom: 16 }}>
        <View style={[coiCard, { paddingHorizontal: 12 }]}>
          {tb.map((t, i) => (
            <ThongBaoRow key={t.id} tb={t} first={i === 0} showWhen />
          ))}
        </View>
        <SapCo
          icon={<Icon name="people" size={40} color={coi.orange} />}
          title="Dòng họ trên Cội Nguồn Việt"
          items={['Gia phả dòng họ, nhiều đời, nhiều chi', 'Thông báo của họ: họp mặt, giỗ tổ', 'Kết nối con cháu ở nhiều nơi']}
          note="Thông báo họ Nguyễn ở trên là dữ liệu mẫu."
        />
      </ScrollView>
    </Screen>
  );
}
