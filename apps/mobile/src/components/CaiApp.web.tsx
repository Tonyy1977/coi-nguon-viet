/**
 * Bản web: mời người xem thêm Cội Nguồn Việt vào màn hình chính để mở như app (toàn màn hình, icon cây đa, nhận nhắc giỗ).
 * Người xem không phải tự tìm:
 * - Android (Chrome, Edge, Samsung Internet): nút "Cài app" bật đúng hộp cài của trình duyệt.
 * - iPhone: "Xem cách" mở hướng dẫn ngắn có hình nút Chia sẻ, Thêm vào MH chính.
 * - Đang mở trong Zalo, Messenger, Facebook...: các app này không cho thêm vào màn hình chính, nên hướng dẫn mở bằng Safari /
 *   Chrome (Android có nút mở thẳng Chrome), kèm nút chép link.
 * Mở từ màn hình chính rồi, hoặc trên máy tính, thì không hiện gì.
 *
 * Ba chỗ hiện: thanh nổi cuối trang chủ (bấm ✕ ẩn 3 ngày), thẻ ở bước đầu (iPhone nên thêm trước rồi mới bắt đầu vì app
 * ngoài màn hình chính giữ dữ liệu riêng với Safari), dòng trong mục Tôi (lúc nào cũng tìm lại được).
 */
import { ReactNode, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { XetCai } from '@/lib/caiAppXet';
import { anThanh, chepLink, linkGoc, moBangChrome, moHopCai, thanhDangAn, useCaiApp } from '@/lib/caiAppWeb';
import { coi, light } from '@/lib/theme';

const ICON = { uri: '/icons/icon-192.png' };
const CO_HIEN = (x: XetCai) => x.loai !== 'da-cai' && x.loai !== 'khong';

/**
 * Chữ trên thanh / thẻ và việc của nút chính, theo máy. Thanh nổi và thẻ hẹp (còn nút chính) nên tiêu đề ngắn; dòng trong mục
 * Tôi rộng nên dùng tiêu đề dài.
 */
function noiDung(x: XetCai) {
  if (x.loai === 'trong-app') {
    const tdu = x.he === 'ios' ? 'Safari' : 'Chrome';
    return { tieuDe: `Mở bằng ${tdu}`, tieuDeDai: `Mở bằng ${tdu} để cài app`, phu: `Trong ${x.app} không cài app được.`, nut: 'Xem cách' };
  }
  if (x.loai === 'nut') {
    return { tieuDe: 'Cài như app', tieuDeDai: 'Cài như app', phu: 'Mở toàn màn hình, nhận nhắc giỗ.', nut: 'Cài app' };
  }
  return { tieuDe: 'Cài như app', tieuDeDai: 'Thêm vào màn hình chính', phu: 'Thêm vào màn hình chính, nhận nhắc giỗ.', nut: 'Xem cách' };
}

/** Nút chính: trình duyệt có hộp cài thì bật hộp cài, còn lại mở hướng dẫn. */
function useHanhDong(x: XetCai) {
  const [mo, setMo] = useState(false);
  const bam = async () => {
    if (x.loai === 'nut') {
      await moHopCai();
      return;
    }
    setMo(true);
  };
  const huongDan = <HuongDan x={x} mo={mo} dong={() => setMo(false)} />;
  return { bam, huongDan };
}

function NutChinh({ chu, onPress }: { chu: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 38,
        paddingHorizontal: 14,
        borderRadius: 19,
        backgroundColor: light.accent,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontSize: 14, fontWeight: '700', color: light.onAccent }}>{chu}</Text>
    </Pressable>
  );
}

/** Thanh nổi cuối trang chủ. */
export function CaiAppNoi() {
  const x = useCaiApp();
  const [an, setAn] = useState(thanhDangAn);
  const { bam, huongDan } = useHanhDong(x);
  if (!CO_HIEN(x) || an) return null;
  const n = noiDung(x);
  return (
    <>
      <View
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 10,
          paddingLeft: 10,
          paddingRight: 6,
          borderRadius: 16,
          backgroundColor: coi.card,
          borderWidth: 1,
          borderColor: light.hairline,
          boxShadow: '0 4px 18px rgba(122,74,30,0.28)',
        }}
      >
        <Image source={ICON} style={{ width: 40, height: 40, borderRadius: 9 }} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700', color: coi.ink }}>
            {n.tieuDe}
          </Text>
          <Text numberOfLines={2} style={{ marginTop: 1, fontSize: 12.5, lineHeight: 17, color: coi.soft }}>
            {n.phu}
          </Text>
        </View>
        <NutChinh chu={n.nut} onPress={bam} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ẩn, để sau"
          hitSlop={8}
          onPress={() => {
            anThanh();
            setAn(true);
          }}
          style={{ width: 28, height: 38, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 17, color: coi.soft }}>✕</Text>
        </Pressable>
      </View>
      {huongDan}
    </>
  );
}

/** Thẻ ở bước đầu (xưng hô): mời thêm vào màn hình chính trước khi bắt đầu. */
export function CaiAppThe() {
  const x = useCaiApp();
  const { bam, huongDan } = useHanhDong(x);
  if (!CO_HIEN(x)) return null;
  const n = noiDung(x);
  return (
    <View
      style={{
        marginTop: 10,
        padding: 12,
        borderRadius: 14,
        backgroundColor: coi.card,
        borderWidth: 1,
        borderColor: light.fieldBorder,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Image source={ICON} style={{ width: 36, height: 36, borderRadius: 8 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: coi.ink }}>{n.tieuDe}</Text>
          <Text style={{ fontSize: 12.5, lineHeight: 17, color: coi.soft }}>{n.phu}</Text>
        </View>
        <NutChinh chu={n.nut} onPress={bam} />
      </View>
      {x.he === 'ios' && (
        <Text style={{ fontSize: 12.5, lineHeight: 18, color: coi.soft }}>
          Nên thêm trước rồi mở từ icon ngoài màn hình chính mới bắt đầu: trên iPhone, app ngoài màn hình chính giữ dữ liệu riêng
          với Safari.
        </Text>
      )}
      {huongDan}
    </View>
  );
}

/** Dòng trong mục Tôi: lúc nào cũng tìm lại được. */
export function CaiAppDong() {
  const x = useCaiApp();
  const { bam, huongDan } = useHanhDong(x);
  if (!CO_HIEN(x)) return null;
  const n = noiDung(x);
  return (
    <>
      <Text style={{ marginTop: 20, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>ỨNG DỤNG</Text>
      <Pressable
        accessibilityRole="button"
        onPress={bam}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: light.hairline,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Image source={ICON} style={{ width: 32, height: 32, borderRadius: 7 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, color: light.ink }}>{n.tieuDeDai}</Text>
          <Text style={{ fontSize: 12, color: light.soft }}>{n.phu}</Text>
        </View>
        <Text style={{ fontSize: 14, fontWeight: '700', color: light.accentText }}>{n.nut} ›</Text>
      </Pressable>
      {huongDan}
    </>
  );
}

/* ---------- hướng dẫn từng bước ---------- */

const NET = { stroke: '#1C7CF4', strokeWidth: 1.9, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Nút Chia sẻ của iPhone: hộp vuông có mũi tên lên. */
function IconChiaSe() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M8.5 9.5H7a1.8 1.8 0 0 0-1.8 1.8v8.4A1.8 1.8 0 0 0 7 21.5h10a1.8 1.8 0 0 0 1.8-1.8v-8.4A1.8 1.8 0 0 0 17 9.5h-1.5" {...NET} />
      <Path d="M12 14.5V2.8M8.4 6.2L12 2.6l3.6 3.6" {...NET} />
    </Svg>
  );
}

/** Mục "Thêm vào MH chính": ô vuông bo góc có dấu cộng. */
function IconThem() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Rect x={3.2} y={3.2} width={17.6} height={17.6} rx={4.5} {...NET} stroke={coi.ink} />
      <Path d="M12 8v8M8 12h8" {...NET} stroke={coi.ink} />
    </Svg>
  );
}

/** Ba chấm: dọc (menu Chrome Android) hoặc ngang (••• của Safari, Zalo, Messenger). */
function IconBaCham({ doc }: { doc?: boolean }) {
  const pts = doc ? [5, 12, 19].map((y) => [12, y]) : [5, 12, 19].map((xx) => [xx, 12]);
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {pts.map(([cx, cy]) => (
        <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2} fill={coi.ink} />
      ))}
    </Svg>
  );
}

function Buoc({ so, children, icon }: { so: number; children: ReactNode; icon?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: light.chip, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: light.chipText }}>{so}</Text>
      </View>
      <Text style={{ flex: 1, fontSize: 15, lineHeight: 21, color: coi.ink }}>{children}</Text>
      {icon && (
        <View style={{ width: 38, height: 38, borderRadius: 9, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: light.hairline, alignItems: 'center', justifyContent: 'center' }}>
          {icon}
        </View>
      )}
    </View>
  );
}

const B = ({ children }: { children: ReactNode }) => <Text style={{ fontWeight: '700' }}>{children}</Text>;

function ChepLink() {
  const [daChep, setDaChep] = useState<boolean | null>(null);
  return (
    <View style={{ marginTop: 6, padding: 10, borderRadius: 12, backgroundColor: light.bg, borderWidth: 1, borderColor: light.hairline, gap: 8 }}>
      <Text selectable style={{ fontSize: 14, color: coi.ink }}>
        {linkGoc()}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={async () => setDaChep(await chepLink())}
        style={({ pressed }) => ({ alignSelf: 'flex-start', paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: 1, borderColor: light.accent, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
      >
        <Text style={{ fontSize: 14, fontWeight: '700', color: light.accentText }}>
          {daChep === true ? 'Đã chép link' : daChep === false ? 'Chưa chép được: giữ tay lên link để chép' : 'Chép link'}
        </Text>
      </Pressable>
    </View>
  );
}

function CacBuoc({ x }: { x: XetCai }) {
  if (x.loai === 'trong-app' && x.he === 'ios') {
    return (
      <>
        <Buoc so={1} icon={<IconBaCham />}>
          Bấm <B>•••</B> ở góc trên, chọn <B>Mở bằng Safari</B> hoặc <B>Mở bằng trình duyệt</B>.
        </Buoc>
        <Buoc so={2}>Không thấy thì chép link rồi dán vào Safari:</Buoc>
        <ChepLink />
        <Buoc so={3} icon={<IconChiaSe />}>
          Trong Safari, bấm <B>Chia sẻ</B> rồi <B>Thêm vào MH chính</B>.
        </Buoc>
      </>
    );
  }
  if (x.loai === 'trong-app') {
    return (
      <>
        <Buoc so={1}>
          Bấm nút dưới đây, hoặc bấm <B>⋮</B> ở góc trên rồi chọn <B>Mở bằng trình duyệt</B>.
        </Buoc>
        <View style={{ alignSelf: 'flex-start', marginLeft: 36 }}>
          <NutChinh chu="Mở bằng Chrome" onPress={moBangChrome} />
        </View>
        <Buoc so={2}>Không được thì chép link rồi dán vào Chrome:</Buoc>
        <ChepLink />
        <Buoc so={3} icon={<IconBaCham doc />}>
          Trong Chrome, bấm <B>⋮</B> rồi <B>Cài đặt ứng dụng</B> hoặc <B>Thêm vào màn hình chính</B>.
        </Buoc>
      </>
    );
  }
  if (x.he === 'android') {
    return (
      <>
        <Buoc so={1} icon={<IconBaCham doc />}>
          Bấm <B>⋮</B> ở góc trên bên phải (Samsung Internet: <B>☰</B> ở dưới).
        </Buoc>
        <Buoc so={2}>
          Chọn <B>Cài đặt ứng dụng</B> hoặc <B>Thêm vào màn hình chính</B>.
        </Buoc>
        <Buoc so={3}>
          Bấm <B>Cài đặt</B>. Icon cây đa hiện ngoài màn hình chính, mở từ đó là dùng như app.
        </Buoc>
      </>
    );
  }
  return (
    <>
      <Buoc so={1} icon={<IconChiaSe />}>
        Bấm nút <B>Chia sẻ</B> {x.safari ? 'ở thanh dưới màn hình' : 'ở thanh địa chỉ'}. Không thấy thì bấm <B>•••</B> trước rồi chọn{' '}
        <B>Chia sẻ</B>.
      </Buoc>
      <Buoc so={2} icon={<IconThem />}>
        Kéo xuống, chọn <B>Thêm vào MH chính</B>.
      </Buoc>
      <Buoc so={3}>
        Bấm <B>Thêm</B>. Icon cây đa hiện ngoài màn hình chính: mở từ đó là dùng như app, nhận được nhắc giỗ.
      </Buoc>
      {!x.safari && (
        <>
          <Buoc so={4}>Trình duyệt này không có mục đó thì chép link, mở bằng Safari rồi làm như trên:</Buoc>
          <ChepLink />
        </>
      )}
    </>
  );
}

function HuongDan({ x, mo, dong }: { x: XetCai; mo: boolean; dong: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={mo} transparent animationType="slide" onRequestClose={dong}>
      <Pressable accessibilityLabel="Đóng" onPress={dong} style={{ flex: 1, backgroundColor: 'rgba(28,23,18,0.45)' }} />
      <View
        style={{
          maxHeight: '88%',
          backgroundColor: coi.card,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingTop: 16,
          paddingHorizontal: 16,
          paddingBottom: 16 + insets.bottom,
        }}
      >
        <ScrollView contentContainerStyle={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <Image source={ICON} style={{ width: 44, height: 44, borderRadius: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: coi.ink }}>
                {x.loai === 'trong-app' ? `Mở bằng ${x.he === 'ios' ? 'Safari' : 'Chrome'}` : 'Thêm vào màn hình chính'}
              </Text>
              <Text style={{ fontSize: 13, color: coi.soft }}>
                {x.loai === 'trong-app' ? `${x.app} không cho thêm trang vào màn hình chính.` : 'Mở như app, toàn màn hình, nhận nhắc giỗ.'}
              </Text>
            </View>
          </View>
          <CacBuoc x={x} />
          <Pressable
            accessibilityRole="button"
            onPress={dong}
            style={({ pressed }) => ({ marginTop: 12, minHeight: 50, borderRadius: 14, backgroundColor: light.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
          >
            <Text style={{ fontSize: 16, fontWeight: '700', color: light.onAccent }}>Đã hiểu</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}
