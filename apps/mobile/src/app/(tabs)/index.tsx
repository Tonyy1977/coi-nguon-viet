import { router } from 'expo-router';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CaiAppNoi } from '@/components/CaiApp';
import { HOME_IMG } from '@/components/home/art';
import { ThongBaoRow, coiCard } from '@/components/home/parts';
import { Icon } from '@/components/Icon';
import { sapXepGio } from '@/lib/gio';
import { CARD_OVERLAP, CHIM_LAC_AR, DI_SAN_AR, M, ONLINE_GAP, ONLINE_GHI_CHU, ONLINE_NUT, gioLine, homePlan, lh, obLines } from '@/lib/home';
import { NHAN_LE_ONLINE, PHAT_DUONG_ONLINE, nhanChuaOnline } from '@/lib/online';
import { useStore } from '@/lib/store';
import { thongBaoTrangChu } from '@/lib/thongBao';
import { lunarToday, nextObservance } from '@/lib/time';
import { coi, light } from '@/lib/theme';
import { useFontScale } from '@/lib/useFontScale';

/** Màu nền trên cùng của ô giỗ (phần nối thêm), lộ ra nếu ô cao hơn hình */
const GIO_TOP = '#703304';

/**
 * Trang chủ. Mọi cỡ chữ, chiều cao ô tính sẵn trong homePlan (src/lib/home.ts) theo máy và cỡ chữ của máy,
 * nên chữ ở đây không để hệ điều hành phóng thêm (allowFontScaling={false}).
 */
export default function Home() {
  const { state } = useStore();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const fontScale = useFontScale();

  const { solar, lunar, canChi } = lunarToday();
  const ob = obLines(nextObservance(undefined, state.tonGiao ?? 'khong'));
  const gio = sapXepGio(state.gio, solar)[0];
  const title = `Ngày ${lunar.day} tháng ${lunar.month}${lunar.leap ? ' nhuận' : ''}`;
  const nam = `Năm ${canChi}`;
  const r1 = ob ? ob[0] : 'Xem lịch âm';
  const r2 = ob ? ob[1] : '';
  const gioTitle = gio ? `Giỗ ${gio.ten}` : 'Thêm ngày giỗ';
  const gioFull = gio ? gioLine(gio.toi) : 'Được nhắc trước 1 tuần';
  const gioShort = gio ? gioLine(gio.toi, false) : gioFull;

  const p = homePlan({
    W,
    H,
    insetTop: insets.top,
    insetBottom: insets.bottom,
    fontScale,
    amLich: { title, nam, r1, r2 },
    gio: { title: gioTitle, full: gioFull, short: gioShort },
  });
  const { header: hg, al, gio: gp, online: onl, notices: nt, tiles: tl, gap: GAP } = p;
  const banW = W - 2 * M;

  // Cuộn qua hết ảnh tiêu đề thì hiện nền sau thanh trạng thái để chữ giờ/pin không đè lên thẻ.
  const scrollY = useRef(new Animated.Value(0)).current;
  const fadeAt = Math.max(1, hg.total - insets.top);
  const backdrop = scrollY.interpolate({ inputRange: [fadeAt - 24, fadeAt], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View style={{ flex: 1, backgroundColor: light.bg }}>
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        {/* Ảnh tiêu đề + nút cài đặt */}
        <View style={{ height: hg.total, backgroundColor: coi.sky, overflow: 'hidden' }}>
          <Image
            source={HOME_IMG.header}
            fadeDuration={0}
            accessibilityRole="header"
            accessibilityLabel="Cội Nguồn Việt. Gia đình, Tộc họ, Văn hoá"
            style={{ position: 'absolute', top: hg.top, left: 0, width: W, height: hg.artH }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cài đặt"
            hitSlop={6}
            onPress={() => router.push('/toi')}
            style={({ pressed }) => [
              coiCard,
              {
                position: 'absolute',
                left: hg.gear.cx - hg.gear.r,
                top: hg.gear.cy - hg.gear.r,
                width: hg.gear.r * 2,
                height: hg.gear.r * 2,
                borderRadius: hg.gear.r,
                alignItems: 'center',
                justifyContent: 'center',
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Icon name="gear" size={24} color={coi.orange} />
          </Pressable>
        </View>

        {/* Âm lịch hôm nay */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Âm lịch hôm nay: ${title}, ${nam}. ${ob ? ob.join(' ') : ''}`}
          onPress={() => router.push('/lich')}
          style={({ pressed }) => [
            coiCard,
            {
              marginHorizontal: M,
              marginTop: -CARD_OVERLAP,
              height: al.h,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 12,
            },
            pressed && { opacity: 0.85 },
          ]}
        >
          <View style={{ width: al.leftW }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Icon name="calendar-dots" size={al.icon} color={coi.orange} />
              <T size={al.lab} lhr={1.28}>
                Âm lịch hôm nay
              </T>
            </View>
            <T size={al.ttl} lhr={1.2} bold style={{ marginTop: 3 }}>
              {title}
            </T>
            <T size={al.lab} lhr={1.28} style={{ marginTop: 1 }}>
              {nam}
            </T>
          </View>
          <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 12, marginHorizontal: 10, backgroundColor: coi.line }} />
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ flex: 1 }}>
              <T size={al.rgt} lhr={1.3}>
                {r1}
              </T>
              {r2 ? (
                <T size={al.rgt} lhr={1.3}>
                  {r2}
                </T>
              ) : null}
            </View>
            <Icon name="chevron" size={al.chev} color={coi.link} />
          </View>
        </Pressable>

        {/* Ngày giỗ sắp tới: hình bàn thờ neo đáy, ô cao theo 3 dòng chữ */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gio ? `Ngày giỗ sắp tới: ${gioTitle}, ${gioFull}` : 'Thêm ngày giỗ'}
          onPress={() => (gio ? router.push('/lich') : router.push({ pathname: '/gio/them', params: { loai: 'gio' } }))}
          style={({ pressed }) => [{ marginHorizontal: M, marginTop: GAP, borderRadius: 18 }, shadow, pressed && { opacity: 0.9 }]}
        >
          <View style={{ height: gp.h, borderRadius: 18, overflow: 'hidden', backgroundColor: GIO_TOP }}>
            <Image
              source={HOME_IMG.gioLeft}
              fadeDuration={0}
              style={{ position: 'absolute', left: 0, bottom: 0, width: gp.leftW, height: gp.imgH }}
            />
            <Image
              source={HOME_IMG.gioRight}
              fadeDuration={0}
              resizeMode="stretch"
              style={{ position: 'absolute', left: gp.leftW, right: 0, bottom: 0, height: gp.imgH }}
            />
            <View
              style={{
                position: 'absolute',
                left: gp.divX,
                top: gp.h * 0.16,
                bottom: gp.h * 0.16,
                width: 1.5,
                borderRadius: 1,
                backgroundColor: 'rgba(250,236,218,0.8)',
              }}
            />
            <View style={{ position: 'absolute', left: gp.textL, width: gp.textW, top: 0, bottom: 0, justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="calendar-dots" size={gp.icon} color={coi.gioSoft} />
                <T size={gp.lab} color={coi.gioSoft}>
                  Ngày giỗ sắp tới
                </T>
              </View>
              <T size={gp.ttl} lhr={1.15} bold color={coi.gioText} style={{ marginTop: 1 }}>
                {gioTitle}
              </T>
              <T size={gp.date} color={coi.gioSoft} style={{ marginTop: 1 }}>
                {gp.dateText}
              </T>
            </View>
            <View style={{ position: 'absolute', right: 8, top: 0, bottom: 0, justifyContent: 'center' }}>
              <Icon name="chevron" size={gp.chev} color={coi.gioText} />
            </View>
          </View>
        </Pressable>

        {/* Đi chùa online · Đi lễ online: vào thẳng phòng chung, không cần kết nối chùa / nhà thờ nào (Khoa chốt 29/11/2026).
            Banner ảnh bàn thờ cho thu hút (30/11/2026). */}
        <View style={{ flexDirection: 'row', gap: ONLINE_GAP, marginHorizontal: M, marginTop: GAP }}>
          <BannerOnline
            ten={ONLINE_NUT[0]}
            ghiChu={ONLINE_GHI_CHU[0]}
            anh={HOME_IMG.onlineChua}
            nhanLuc={nhanChuaOnline}
            moTa="Vào Phật đường online"
            o={onl}
            onPress={() => router.push({ pathname: '/phong-tung', params: { id: PHAT_DUONG_ONLINE.id } })}
          />
          <BannerOnline
            ten={ONLINE_NUT[1]}
            ghiChu={ONLINE_GHI_CHU[1]}
            anh={HOME_IMG.onlineLe}
            nhanLuc={nhanLe}
            moTa="Vào Thánh đường online"
            o={onl}
            onPress={() => router.push('/thanh-duong')}
          />
        </View>

        {/* Thông báo mới */}
        <View style={[coiCard, { marginHorizontal: M, marginTop: GAP, height: nt.h, paddingHorizontal: 12, paddingVertical: 2 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: nt.headH }}>
            <Icon name="megaphone" size={nt.megaphone} color={coi.orange} />
            <T size={nt.head} bold style={{ flex: 1, marginLeft: 9 }} header>
              Thông báo mới
            </T>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Xem tất cả thông báo"
              hitSlop={8}
              onPress={() => router.push('/thong-bao')}
              style={{ flexDirection: 'row', alignItems: 'center', height: nt.headH, paddingLeft: 8 }}
            >
              <T size={nt.link} color={coi.link} style={{ fontWeight: '500' }}>
                Xem tất cả
              </T>
              <Icon name="chevron" size={nt.chev} color={coi.link} />
            </Pressable>
          </View>
          {thongBaoTrangChu(state.follows).slice(0, nt.count).map((tb) => (
            <ThongBaoRow
              key={tb.id}
              tb={tb}
              sz={{
                title: nt.title,
                desc: nt.desc,
                lhTitle: nt.lhTitle,
                lhDesc: nt.lhDesc,
                descLines: nt.descLines,
                padV: nt.padV,
                rowH: nt.rowH,
                icon: nt.icon,
                iconW: nt.iconW,
                chev: nt.chev,
              }}
            />
          ))}
        </View>

        {/* Gia đình · Tộc họ · Văn hoá */}
        <View style={{ flexDirection: 'row', gap: 7, marginHorizontal: M, marginTop: GAP }}>
          <Tile title="Gia đình" sub="Gắn kết yêu thương" tl={tl} onPress={() => router.push('/gia-dinh')}>
            <Icon name="house-heart" size={tl.icon} color={coi.orange} />
          </Tile>
          <Tile title="Tộc họ" sub="Kết nối dòng họ" tl={tl} onPress={() => router.push('/toc-ho')}>
            <Icon name="people" size={tl.icon} color={coi.orange} />
          </Tile>
          <Tile title="Văn hoá" sub="Giữ gìn bản sắc" tl={tl} onPress={() => router.push('/van-hoa')}>
            <Image source={HOME_IMG.chimLac} fadeDuration={0} style={{ height: tl.chimLacH, width: tl.chimLacH * CHIM_LAC_AR }} />
          </Tile>
        </View>

        {/* Tuần lễ Di sản Việt */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tuần lễ Di sản Việt. Bảo tồn và lan toả văn hoá dân tộc"
          onPress={() => router.push('/van-hoa')}
          style={({ pressed }) => [{ marginHorizontal: M, marginTop: 16, borderRadius: 16 }, shadow, pressed && { opacity: 0.9 }]}
        >
          <View style={{ borderRadius: 16, overflow: 'hidden' }}>
            <Image source={HOME_IMG.diSan} fadeDuration={0} style={{ width: banW, height: banW / DI_SAN_AR }} />
          </View>
        </Pressable>

        <Text allowFontScaling={false} style={{ marginHorizontal: M + 4, marginTop: 14, fontSize: 11, color: light.soft }}>
          Thông báo, Tộc họ và Văn hoá đang là dữ liệu mẫu để xem giao diện.
        </Text>
      </Animated.ScrollView>

      {/* Nền sau thanh trạng thái, hiện khi đã cuộn qua ảnh tiêu đề */}
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top, backgroundColor: light.bg, opacity: backdrop }}
      />

      {/* bản web: mời thêm vào màn hình chính (app điện thoại không hiện) */}
      <CaiAppNoi />
    </View>
  );
}

const shadow = {
  backgroundColor: coi.card,
  shadowColor: coi.shadow,
  shadowOpacity: 0.16,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

/**
 * Chữ một dòng với cỡ đã tính sẵn. Không phóng thêm theo máy; nếu chữ thật vẫn rộng hơn ước lượng
 * thì tự thu nhỏ một chút (tối đa 15%) thay vì xuống dòng hay bị cắt.
 */
function T({
  size,
  lhr = 1.25,
  bold,
  color = coi.ink,
  style,
  header,
  children,
}: {
  size: number;
  lhr?: number;
  bold?: boolean;
  color?: string;
  style?: object;
  header?: boolean;
  children: ReactNode;
}) {
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.85}
      accessibilityRole={header ? 'header' : undefined}
      style={[{ fontSize: size, lineHeight: lh(size, lhr), color, fontWeight: bold ? '700' : '400' }, style]}
    >
      {children}
    </Text>
  );
}

/** Một nút của hàng Đi chùa online / Đi lễ online: biểu tượng, nhãn một dòng (cỡ tính sẵn cho vừa), mũi tên. */
const nhanLe = () => ({ chu: NHAN_LE_ONLINE, dang: false });
const BONG_CHU = { textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 };

/**
 * Banner Đi chùa online / Đi lễ online: nền ảnh bàn thờ (tượng / thánh giá lệch phải, nửa dưới phủ nâu), góc trên trái là nhãn
 * nhỏ (giờ tụng kinh, "Đang tụng kinh" có chấm nhấp nháy, "Mở cửa 24/24"), dưới trái là tên đậm và một dòng ghi chú. Nhãn tự đổi
 * theo giờ (xét lại mỗi 30 giây).
 */
function BannerOnline({ ten, ghiChu, anh, nhanLuc, moTa, o, onPress }: {
  ten: string;
  ghiChu: string;
  anh: number;
  nhanLuc: (d: Date) => { chu: string; dang: boolean };
  moTa: string;
  o: ReturnType<typeof homePlan>['online'];
  onPress: () => void;
}) {
  const [bayGio, setBayGio] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setBayGio(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const { chu, dang } = nhanLuc(bayGio);
  const [nhay] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!dang) {
      nhay.setValue(1);
      return;
    }
    const vong = Animated.loop(
      Animated.sequence([
        Animated.timing(nhay, { toValue: 0.25, duration: 700, useNativeDriver: true }),
        Animated.timing(nhay, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    vong.start();
    return () => vong.stop();
  }, [dang, nhay]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ten}. ${ghiChu}. ${chu}. ${moTa}`}
      onPress={onPress}
      style={({ pressed }) => [{ flex: 1, height: o.h, borderRadius: 16, overflow: 'hidden', backgroundColor: '#2A170A' }, pressed && { opacity: 0.88 }]}
    >
      <Image source={anh} fadeDuration={0} resizeMode="cover" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} />
      {o.gon ? (
        // bản gọn (máy rất thấp): phủ tối cả banner, không có nhãn nhỏ, tên + ghi chú ở dưới như bản thường
        <>
          <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(28,14,4,0.4)' }} />
          <View style={{ position: 'absolute', left: o.padH, right: o.padH, bottom: o.padV }}>
            <T size={o.title} lhr={1.15} bold color="#FFFFFF" style={BONG_CHU}>
              {ten}
            </T>
            <T size={o.note} color="#FBEBD2" style={BONG_CHU}>
              {ghiChu}
            </T>
          </View>
        </>
      ) : (
        <>
          <View style={{ position: 'absolute', top: o.padV, left: o.padH, height: o.topRow, flexDirection: 'row', alignItems: 'center' }}>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: o.chipH, paddingHorizontal: o.chipPadH, borderRadius: 999, backgroundColor: dang ? '#C2410C' : 'rgba(28,14,4,0.62)' }}
            >
              <Animated.View style={{ width: o.dot, height: o.dot, borderRadius: o.dot / 2, backgroundColor: dang ? '#FFFFFF' : '#F6C453', opacity: nhay }} />
              <T size={o.chip} bold color="#FFF7EC">
                {chu}
              </T>
            </View>
          </View>
          <View style={{ position: 'absolute', left: o.padH, right: o.padH, bottom: o.padV }}>
            <T size={o.title} lhr={1.15} bold color="#FFFFFF" style={BONG_CHU}>
              {ten}
            </T>
            <T size={o.note} color="#FBEBD2" style={BONG_CHU}>
              {ghiChu}
            </T>
          </View>
        </>
      )}
      {/* mũi tên › cạnh phải như thẻ ngày giỗ phía trên; vệt tối lệch xuống 1 điểm cho nổi trên mọi chỗ của ảnh */}
      <View pointerEvents="none" style={{ position: 'absolute', right: o.chevR, top: 0, bottom: 0, justifyContent: 'center' }}>
        <View>
          <View style={{ position: 'absolute', left: 0, top: 1 }}>
            <Icon name="chevron" size={o.chev} color="rgba(0,0,0,0.55)" />
          </View>
          <Icon name="chevron" size={o.chev} color="#FFF7EC" />
        </View>
      </View>
    </Pressable>
  );
}

function Tile({ title, sub, tl, onPress, children }: { title: string; sub: string; tl: ReturnType<typeof homePlan>['tiles']; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      onPress={onPress}
      style={({ pressed }) => [coiCard, { flex: 1, height: tl.h, alignItems: 'center', paddingTop: tl.padV, paddingHorizontal: 2 }, pressed && { opacity: 0.85 }]}
    >
      <View style={{ height: tl.iconBox, justifyContent: 'center', alignItems: 'center' }}>{children}</View>
      <T size={tl.title} lhr={1.2} bold style={{ marginTop: 3 }}>
        {title}
      </T>
      <T size={tl.sub} color={coi.ink} style={{ opacity: 0.86, marginTop: 2 }}>
        {sub}
      </T>
    </Pressable>
  );
}
