import { router } from 'expo-router';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Icon, IconName } from '@/components/Icon';
import { ThongBao } from '@/lib/thongBao';
import { coi, light } from '@/lib/theme';

/** Thẻ kem có viền sáng và bóng mềm như ảnh thiết kế. */
export const coiCard: ViewStyle = {
  backgroundColor: coi.card,
  borderRadius: 18,
  borderWidth: 1,
  borderColor: coi.rim,
  shadowColor: coi.shadow,
  shadowOpacity: 0.13,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

export const ICON_LOAI: Record<ThongBao['loai'], IconName> = {
  chua: 'calendar-dots',
  'toc-ho': 'people',
  'van-hoa': 'book-open',
};

export function moThongBao(tb: ThongBao) {
  // chùa sắp / đang tụng: vào thẳng Phật đường của chùa để xem trực tiếp; bài đăng của chùa: mở trang chùa
  if (tb.loai === 'chua' && tb.templeId && tb.vaoPhatDuong) router.push({ pathname: '/phong-tung', params: { id: tb.templeId } });
  else if (tb.loai === 'chua' && tb.templeId) router.push({ pathname: '/chua/[id]', params: { id: tb.templeId } });
  else if (tb.loai === 'toc-ho') router.push('/toc-ho');
  else router.push('/van-hoa');
}

/** Cỡ chữ đã tính sẵn (trang chủ): chữ không phóng thêm theo máy. */
export interface ThongBaoSize {
  title: number;
  desc: number;
  lhTitle: number;
  lhDesc: number;
  descLines: number;
  padV: number;
  /** chiều cao cả dòng (đã tính sẵn) */
  rowH: number;
  icon: number;
  iconW: number;
  chev: number;
}

export function ThongBaoRow({ tb, sz, first = false, showWhen = false }: { tb: ThongBao; sz?: ThongBaoSize; first?: boolean; showWhen?: boolean }) {
  const fixed = !!sz;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tb.tieuDe}. ${tb.moTa}`}
      onPress={() => moThongBao(tb)}
      style={({ pressed }) => [
        sz ? { flexDirection: 'row', alignItems: 'center', height: sz.rowH } : { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, minHeight: 48 },
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: coi.hair },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={{ width: sz ? sz.iconW : 42 }}>
        <Icon name={tb.vaoPhatDuong ? 'temple' : ICON_LOAI[tb.loai]} size={sz ? sz.icon : 29} color={tb.loai === 'van-hoa' ? coi.rust : coi.orange} />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          allowFontScaling={!fixed}
          numberOfLines={1}
          style={[{ fontWeight: '700', color: coi.ink }, sz ? { fontSize: sz.title, lineHeight: sz.lhTitle } : { fontSize: 15.5 }]}
        >
          {tb.tieuDe}
        </Text>
        <Text
          allowFontScaling={!fixed}
          numberOfLines={sz ? sz.descLines : showWhen ? 3 : 2}
          style={[{ color: coi.ink, opacity: 0.86, marginTop: 1 }, sz ? { fontSize: sz.desc, lineHeight: sz.lhDesc } : { fontSize: 13.5, lineHeight: 19 }]}
        >
          {tb.moTa}
        </Text>
        {showWhen && <Text style={{ fontSize: 12, color: coi.soft, marginTop: 3 }}>{tb.khi}</Text>}
      </View>
      <View style={{ marginLeft: 6 }}>
        <Icon name="chevron" size={sz ? sz.chev : 18} color={coi.link} />
      </View>
    </Pressable>
  );
}

/** Đầu trang phụ: nút quay lại + tiêu đề + dòng phụ. */
export function TrangPhuHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={{ width: 44, height: 44, justifyContent: 'center', marginLeft: -8 }}
      >
        <Icon name="back" size={24} color={coi.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '700', color: coi.ink }}>
        {title}
      </Text>
      {sub ? <Text style={{ fontSize: 15, color: coi.soft, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}

/** Khối "Sắp có": nói rõ phần này chưa làm và dự kiến có gì. */
export function SapCo({ icon, title, items, note }: { icon: ReactNode; title: string; items: string[]; note?: string }) {
  return (
    <View style={[coiCard, { padding: 16, marginTop: 14 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {icon}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: coi.ink }}>{title}</Text>
          <View style={{ alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: coi.pill }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: coi.tabText }}>Sắp có</Text>
          </View>
        </View>
      </View>
      <Text style={{ fontSize: 14, color: coi.soft, marginTop: 12 }}>Dự kiến gồm:</Text>
      {items.map((it) => (
        <View key={it} style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          <Text style={{ fontSize: 15, color: coi.orange, lineHeight: 21 }}>•</Text>
          <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: coi.ink }}>{it}</Text>
        </View>
      ))}
      {note ? <Text style={{ fontSize: 12, color: light.soft, marginTop: 12 }}>{note}</Text> : null}
    </View>
  );
}
