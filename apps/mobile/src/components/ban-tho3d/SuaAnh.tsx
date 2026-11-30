import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, GestureResponderEvent, Image, Modal, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { NGHIENG_MAX, PHONG_MAX, RONG_LUU, kepDich, khungCat, tyLePhu, vungCat } from '@/lib/suaAnh';
import { ACCENT, Btn, EDGE, GOLD } from './ui';

/** Ảnh đang chỉnh: bản làm việc (đã thu nhỏ, đã xoay đúng chiều theo EXIF) và cỡ thật của nó. */
type Anh = { uri: string; W: number; H: number };
const NEN = '#120B07';
/** Cạnh dài tối đa của bản làm việc: đủ nét cho ảnh lưu (rộng 900), xoay / cắt nhanh trên máy yếu. */
const CANH_LAM_VIEC = 2048;

/** Thước kéo ngang (nghiêng, phóng to): kéo trên thước để đổi, hai nút − + chỉnh từng nấc. */
function Thuoc({ nhan, chu, giaTri, min, max, nac, onDoi }: { nhan: string; chu: string; giaTri: number; min: number; max: number; nac: number; onDoi: (v: number) => void }) {
  const [rong, setRong] = useState(1);
  // kéo: nhớ chỗ đặt ngón và giá trị lúc đó, giá trị mới theo quãng kéo (cả thước là trọn khoảng min..max)
  const batDau = useRef({ x: 0, v: giaTri });
  const theoNgon = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      batDau.current = { x: e.nativeEvent.pageX, v: giaTri };
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const b = batDau.current;
      onDoi(Math.min(max, Math.max(min, b.v + ((e.nativeEvent.pageX - b.x) / rong) * (max - min))));
    },
  };
  const tile = (giaTri - min) / (max - min);
  const doi = (d: number) => onDoi(Math.min(max, Math.max(min, Math.round((giaTri + d) / nac) * nac)));
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color: '#B8A48C', fontSize: 13 }}>{nhan}</Text>
        <Text style={{ color: GOLD, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{chu}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${nhan}: bớt`} onPress={() => doi(-nac)} style={kieuNutNho}>
          <Text style={{ color: GOLD, fontSize: 20, fontWeight: '700' }}>−</Text>
        </Pressable>
        <View
          {...theoNgon}
          accessibilityLabel={`${nhan}: kéo để chỉnh`}
          onLayout={(e) => setRong(Math.max(1, e.nativeEvent.layout.width))}
          style={{ flex: 1, height: 36, justifyContent: 'center' }}
        >
          <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: EDGE }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: `${tile * 100}%`, marginLeft: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: GOLD, borderWidth: 2, borderColor: '#2B1810' }} />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${nhan}: thêm`} onPress={() => doi(nac)} style={kieuNutNho}>
          <Text style={{ color: GOLD, fontSize: 20, fontWeight: '700' }}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}
const kieuNutNho = { width: 40, height: 36, borderRadius: 10, borderWidth: 1.5, borderColor: ACCENT, alignItems: 'center', justifyContent: 'center' } as const;

/**
 * Chỉnh ảnh thờ trước khi dùng (Khoa 30/11/2026: chụp lại ảnh hay bị lệch, nghiêng, không vuông vức): cắt đúng khung 3:4,
 * kéo để dời, hai ngón để phóng to, thước Nghiêng để xoay từng chút cho thẳng, nút Xoay 90°. Làm hết trên máy
 * (expo-image-manipulator), không gửi ảnh đi đâu. Xong trả về ảnh mới (rộng tối đa 900); Hủy là bỏ ảnh vừa chọn.
 */
export function SuaAnh({ nguon, onXong, onHuy }: { nguon: string | null; onXong: (uri: string) => void; onHuy: () => void }) {
  const insets = useSafeAreaInsets();
  const [anh, setAnh] = useState<Anh | null>(null);
  const [loi, setLoi] = useState(false);
  const [quay, setQuay] = useState(0); // số lần xoay 90° theo chiều kim đồng hồ
  const [nghieng, setNghieng] = useState(0); // độ, dương theo chiều kim đồng hồ
  const [phong, setPhong] = useState(1); // so với vừa khít khung
  const [dich, setDich] = useState({ tx: 0, ty: 0 }); // tâm ảnh so với tâm khung (điểm màn hình), chưa kẹp
  const [vung, setVung] = useState({ w: 0, h: 0 });
  const [dangLuu, setDangLuu] = useState(false);

  // mở ảnh mới: làm lại từ đầu (đặt lại ngay khi vẽ, react.dev "Adjusting some state when a prop changes")
  const [daMo, setDaMo] = useState<string | null>(null);
  if (nguon !== daMo) {
    setDaMo(nguon);
    setAnh(null);
    setLoi(false);
    setQuay(0);
    setNghieng(0);
    setPhong(1);
    setDich({ tx: 0, ty: 0 });
    setDangLuu(false);
  }
  // bản làm việc: thu nhỏ còn cạnh dài 2048, xoay đúng chiều (ảnh điện thoại có thể ghi chiều trong EXIF)
  useEffect(() => {
    if (!nguon) return;
    let bo = false;
    (async () => {
      try {
        const ref = await ImageManipulator.manipulate(nguon, { maxWidth: CANH_LAM_VIEC, maxHeight: CANH_LAM_VIEC }).renderAsync();
        const r = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
        if (!bo) setAnh({ uri: r.uri, W: r.width, H: r.height });
      } catch {
        if (!bo) setLoi(true);
      }
    })();
    return () => {
      bo = true;
    };
  }, [nguon]);

  const { fw, fh } = khungCat(vung.w, vung.h, 18);
  const W = anh ? (quay % 2 ? anh.H : anh.W) : 1;
  const H = anh ? (quay % 2 ? anh.W : anh.H) : 1;
  const k = tyLePhu(W, H, fw, fh, nghieng) * phong;
  const d = kepDich(W, H, fw, fh, nghieng, k, dich.tx, dich.ty);

  // kéo một ngón: dời ảnh; hai ngón: phóng to / thu nhỏ. Nhớ mốc lúc đặt ngón (đổi số ngón giữa chừng thì lấy lại mốc, khỏi giật).
  const batDau = useRef({ x: 0, y: 0, tx: 0, ty: 0, phong: 1, xa: 0, ngon: 0 });
  const xa = (t: readonly { pageX: number; pageY: number }[]) => (t.length >= 2 ? Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY) : 0);
  const chup = (e: GestureResponderEvent) => {
    const t = e.nativeEvent.touches ?? [];
    batDau.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, tx: d.tx, ty: d.ty, phong, xa: xa(t), ngon: Math.max(1, t.length) };
  };
  const theoNgon = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: chup,
    onResponderMove: (e: GestureResponderEvent) => {
      const t = e.nativeEvent.touches ?? [];
      const b = batDau.current;
      if ((t.length >= 2) !== (b.ngon >= 2)) {
        chup(e);
        return;
      }
      if (t.length >= 2 && b.xa > 0) setPhong(Math.min(PHONG_MAX, Math.max(1, (b.phong * xa(t)) / b.xa)));
      else setDich({ tx: b.tx + e.nativeEvent.pageX - b.x, ty: b.ty + e.nativeEvent.pageY - b.y });
    },
  };

  async function xong() {
    if (!anh || dangLuu) return;
    setDangLuu(true);
    try {
      const ctx = ImageManipulator.manipulate(anh.uri);
      ctx.rotate(quay * 90 + nghieng);
      const xoay = await ctx.renderAsync();
      const v = vungCat(W, H, fw, fh, nghieng, k, d.tx, d.ty, xoay.width, xoay.height);
      ctx.crop(v);
      // chỉ đưa bề ngang (bản web coi height: null là cao 0 rồi lỗi), bề cao tự theo tỉ lệ
      if (v.width > RONG_LUU) ctx.resize({ width: RONG_LUU });
      const ra = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      onXong(ra.uri);
    } catch {
      setDangLuu(false);
      Alert.alert('Chưa chỉnh được ảnh', 'Bạn thử lại, hoặc chọn ảnh khác.');
    }
  }

  const cx = vung.w / 2;
  const cy = vung.h / 2;
  const trai = cx - fw / 2;
  const tren = cy - fh / 2;
  const mo = 'rgba(0,0,0,0.62)';
  return (
    <Modal visible={nguon !== null} animationType="slide" onRequestClose={onHuy}>
      <View style={{ flex: 1, backgroundColor: NEN, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10 }}>
        <Text style={{ color: GOLD, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Chỉnh ảnh thờ</Text>
        <Text style={{ color: '#B8A48C', fontSize: 13, textAlign: 'center', marginTop: 2, paddingHorizontal: 16 }}>
          Kéo để dời ảnh, hai ngón để phóng to. Nghiêng cho mặt người thẳng theo lưới.
        </Text>
        {/* vùng chỉnh: ảnh, che tối ngoài khung, khung 3:4 có lưới chia ba */}
        <View
          {...theoNgon}
          onLayout={(e) => setVung({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
          style={{ flex: 1, marginTop: 8, overflow: 'hidden' }}
        >
          {anh && vung.w > 0 && (
            <>
              <Image
                source={{ uri: anh.uri }}
                accessibilityLabel="Ảnh đang chỉnh"
                style={{ position: 'absolute', left: cx + d.tx - (anh.W * k) / 2, top: cy + d.ty - (anh.H * k) / 2, width: anh.W * k, height: anh.H * k, transform: [{ rotate: `${quay * 90 + nghieng}deg` }] }}
              />
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: tren, backgroundColor: mo }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: tren + fh, bottom: 0, backgroundColor: mo }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: trai, top: tren, height: fh, backgroundColor: mo }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: trai + fw, right: 0, top: tren, height: fh, backgroundColor: mo }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: trai, top: tren, width: fw, height: fh, borderWidth: 2, borderColor: GOLD }}>
                {[1, 2].map((i) => (
                  <View key={`d${i}`} style={{ position: 'absolute', top: 0, bottom: 0, left: (fw * i) / 3 - 1, width: 1, backgroundColor: 'rgba(240,192,96,0.45)' }} />
                ))}
                {[1, 2].map((i) => (
                  <View key={`n${i}`} style={{ position: 'absolute', left: 0, right: 0, top: (fh * i) / 3 - 1, height: 1, backgroundColor: 'rgba(240,192,96,0.45)' }} />
                ))}
              </View>
            </>
          )}
          {!anh && (
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
              {loi ? <Text style={{ color: '#F3E7D3', fontSize: 15 }}>Không mở được ảnh này. Bạn chọn ảnh khác nhé.</Text> : <ActivityIndicator color={GOLD} />}
            </View>
          )}
        </View>
        <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 10 }}>
          <Thuoc nhan="Nghiêng" chu={`${nghieng > 0 ? '+' : ''}${nghieng.toFixed(1)}°`} giaTri={nghieng} min={-NGHIENG_MAX} max={NGHIENG_MAX} nac={0.5} onDoi={setNghieng} />
          <Thuoc nhan="Phóng to" chu={`${Math.round(phong * 100)}%`} giaTri={phong} min={1} max={PHONG_MAX} nac={0.1} onDoi={setPhong} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title="Xoay 90°" onPress={() => setQuay((q) => (q + 1) % 4)} />
            <Btn
              title="Đặt lại"
              onPress={() => {
                setQuay(0);
                setNghieng(0);
                setPhong(1);
                setDich({ tx: 0, ty: 0 });
              }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn title="Hủy" onPress={onHuy} />
            <Btn title={dangLuu ? 'Đang lưu…' : 'Xong'} onPress={() => void xong()} primary dim={!anh || dangLuu} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
