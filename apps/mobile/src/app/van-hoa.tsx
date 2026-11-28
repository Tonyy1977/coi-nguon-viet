import { Image, ScrollView, View, useWindowDimensions } from 'react-native';
import { HOME_IMG } from '@/components/home/art';
import { SapCo, ThongBaoRow, TrangPhuHeader, coiCard } from '@/components/home/parts';
import { Screen } from '@/components/ui';
import { CHIM_LAC_AR, DI_SAN_AR } from '@/lib/home';
import { THONG_BAO_MAU } from '@/lib/thongBao';

export default function VanHoa() {
  const { width: W } = useWindowDimensions();
  const banW = W - 32;
  const tb = THONG_BAO_MAU.filter((t) => t.loai === 'van-hoa');
  return (
    <Screen>
      <TrangPhuHeader title="Văn hoá" sub="Giữ gìn bản sắc" />
      <ScrollView contentContainerStyle={{ paddingTop: 14, paddingBottom: 16 }}>
        <View style={[coiCard, { borderRadius: 18 }]}>
          <View style={{ borderRadius: 18, overflow: 'hidden' }}>
            <Image
              source={HOME_IMG.diSan}
              accessibilityLabel="Tuần lễ Di sản Việt. Bảo tồn và lan toả văn hoá dân tộc"
              style={{ width: banW, height: banW / DI_SAN_AR }}
            />
          </View>
        </View>
        <View style={[coiCard, { paddingHorizontal: 12, marginTop: 12 }]}>
          {tb.map((t, i) => (
            <ThongBaoRow key={t.id} tb={t} first={i === 0} showWhen />
          ))}
        </View>
        <SapCo
          icon={<Image source={HOME_IMG.chimLac} style={{ width: 36 * CHIM_LAC_AR, height: 36 }} />}
          title="Văn hoá Việt"
          items={['Sự kiện văn hoá của cộng đồng nơi bạn ở', 'Phong tục, lễ Tết và ý nghĩa', 'Góc tiếng Việt cho con cháu']}
          note="Tuần lễ Di sản và Chương trình Hội An ở trên là dữ liệu mẫu."
        />
      </ScrollView>
    </Screen>
  );
}
