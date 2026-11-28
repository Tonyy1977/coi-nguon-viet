import { ReactNode, useState } from 'react';
import { Image, LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { anhUri } from '@/lib/anh';
import { AnhTho } from '@/lib/banTho';

export const WOOD = '#2B1810';
export const EDGE = '#6B4A22';
export const GOLD = '#F0C060';
export const ACCENT = '#D9A441';
export const PAD = 8;
export const FR = 3 / 4; // tỉ lệ rộng/cao khung ảnh thờ

/** Một tầng chiếm một phần màn hình; đo kích thước thật rồi đưa cho nội dung. */
export function Tang({ flex, bare, children }: { flex: number; bare?: boolean; children: (w: number, h: number) => ReactNode }) {
  const [sz, setSz] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setSz({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  return (
    <View onLayout={onLayout} style={{ flex, backgroundColor: WOOD, borderRadius: 16, borderWidth: 1.5, borderColor: EDGE, padding: bare ? 0 : PAD, overflow: 'hidden', justifyContent: 'center' }}>
      {sz.h > 0 ? children(sz.w - (bare ? 0 : PAD * 2), sz.h - (bare ? 0 : PAD * 2)) : null}
    </View>
  );
}

export function Btn({ title, onPress, primary, dim }: { title: string; onPress: () => void; primary?: boolean; dim?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? GOLD : 'transparent', borderWidth: 1.5, borderColor: primary ? GOLD : ACCENT, opacity: dim ? 0.7 : 1 }}>
      <Text style={{ color: primary ? '#2B1810' : ACCENT, fontSize: 15, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}

/** Thắp gì: hương, nến, hoặc cả hai (bàn gia tiên Công giáo). */
export type CachThapBtn = 'huong' | 'nen' | 'ca-hai';
const NHAN_THAP: Record<CachThapBtn, { idle: string; burning: string }> = {
  huong: { idle: 'Thắp hương', burning: 'Đang thắp hương' },
  nen: { idle: 'Thắp nến', burning: 'Nến đang cháy' },
  'ca-hai': { idle: 'Thắp nến, hương', burning: 'Đang thắp' },
};

export const Actions = ({ thap, khan, burning, ash, khanLabel, khanPrimary, cach = 'huong' }: { thap: () => void; khan: () => void; burning: boolean; ash: boolean; khanLabel: string; khanPrimary: boolean; cach?: CachThapBtn }) => (
  <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
    <Btn title={burning ? NHAN_THAP[cach].burning : ash ? 'Thắp lại' : NHAN_THAP[cach].idle} onPress={thap} primary dim={burning} />
    <Btn title={khanLabel} onPress={khan} primary={khanPrimary} />
  </View>
);

export const Chip = ({ t, on, off }: { t: string; on: () => void; off?: boolean }) => (
  <Pressable accessibilityRole="button" onPress={off ? undefined : on} style={{ height: 26, paddingHorizontal: 11, borderRadius: 13, justifyContent: 'center', backgroundColor: 'rgba(20,10,5,0.75)', borderWidth: 1, borderColor: ACCENT, opacity: off ? 0.35 : 1 }}>
    <Text style={{ color: GOLD, fontSize: 12, fontWeight: '600' }}>{t}</Text>
  </Pressable>
);

/** Đế gỗ hai bậc đặt dưới ảnh thờ trên mặt bàn. */
export const Plinth = ({ w, h }: { w: number; h: number }) => (
  <View style={{ alignItems: 'center', marginTop: -1 }}>
    <View style={{ width: w * 1.06, height: h * 0.4, backgroundColor: '#9A6633', borderTopLeftRadius: 2, borderTopRightRadius: 2, borderTopWidth: 1, borderColor: '#C48B4E' }} />
    <View style={{ width: w * 1.2, height: h * 0.6, backgroundColor: '#5C3A1C', borderBottomLeftRadius: 3, borderBottomRightRadius: 3, shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } }} />
  </View>
);

/** Khung ảnh thờ bằng gỗ. giox = hôm nay giỗ (viền vàng sáng). sel = đang chọn (viền hồng sen). */
export const Frame = ({ w, h, a, sel, giox, onPress }: { w: number; h: number; a: AnhTho; giox?: boolean; sel?: boolean; onPress?: () => void }) => {
  const b = Math.max(3, w / 18);
  const uri = anhUri(a.tep);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ảnh thờ ${a.ten}`} onPress={onPress} style={{ width: w, height: h, backgroundColor: '#7A4A22', borderRadius: 3, padding: b, borderWidth: sel || giox ? 2 : 1, borderColor: giox ? GOLD : sel ? '#F28BB0' : '#B07C44', shadowColor: giox ? GOLD : '#000', shadowOpacity: giox ? 0.9 : 0.6, shadowRadius: giox ? 10 : 6, shadowOffset: { width: 0, height: 3 } }}>
      <View style={{ flex: 1, backgroundColor: '#2A170C', padding: 1.5 }}>
        <View style={{ flex: 1, backgroundColor: '#3A2A18', justifyContent: 'flex-end', alignItems: 'center', overflow: 'hidden' }}>
          {uri ? (
            <Image source={{ uri }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} resizeMode="cover" />
          ) : (
            <>
              <View style={{ width: w * 0.3, height: w * 0.3, borderRadius: w * 0.15, backgroundColor: '#6B5A44' }} />
              <View style={{ width: w * 0.62, height: w * 0.4, marginTop: 4, borderTopLeftRadius: w * 0.31, borderTopRightRadius: w * 0.31, backgroundColor: '#6B5A44' }} />
            </>
          )}
          <Text numberOfLines={1} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, color: '#fff', fontSize: Math.max(10, w / 8), textAlign: 'center', paddingBottom: 3, paddingTop: 10, textShadowColor: '#000', textShadowRadius: 4 }}>{a.ten}</Text>
        </View>
      </View>
    </Pressable>
  );
};
