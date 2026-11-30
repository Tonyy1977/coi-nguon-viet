import { canChiYear } from '@chua/lunar';
import { type Ref, useRef, useState } from 'react';
import { Pressable, Switch, Text, TextInput, type TextInputInstance, type TextInputKeyPressEvent, View } from 'react-native';
import { Card } from '@/components/ui';
import { type Chieu, NAM_MAX, NAM_MIN, type ONhap, cachHomNay, canHoiNhuan, chuAm, chuDuong, doi, goLaiXong, goXong, nhapHomNay, nhapSauKhiDoiChieu } from '@/lib/doiNgay';
import { thuTrongTuan } from '@/lib/gio';
import { light } from '@/lib/theme';
import { todaySolar } from '@/lib/time';

const CHIEU: { id: Chieu; ten: string; nhan: string }[] = [
  { id: 'duong-am', ten: 'Dương → Âm', nhan: 'Đổi dương lịch sang âm lịch' },
  { id: 'am-duong', ten: 'Âm → Dương', nhan: 'Đổi âm lịch sang dương lịch' },
];

/**
 * Đổi ngày âm dương: màn Đổi ngày (mở từ ô Đổi ngày ở tab Lịch âm). Gõ tới đâu đổi tới đó, mở ra là ngày hôm nay.
 * Dương sang âm thì chạm ngày trên lịch tháng là thấy, nên ô Đổi ngày mở sẵn chiều Âm → Dương (chieuDau).
 */
export function DoiNgay({ chieuDau = 'duong-am' }: { chieuDau?: Chieu }) {
  const today = todaySolar();
  const [chieu, setChieu] = useState<Chieu>(chieuDau);
  const [{ o, nhuan }, setNhap] = useState(() => nhapHomNay(chieuDau, todaySolar()));
  const thangRef = useRef<TextInputInstance>(null);
  const namRef = useRef<TextInputInstance>(null);

  const am = chieu === 'am-duong';
  const lich = am ? 'âm lịch' : 'dương lịch';
  const kq = doi(chieu, o, nhuan);
  const cach = kq.ok ? cachHomNay(kq.duong, today) : '';
  const hoiNhuan = canHoiNhuan(chieu, o);
  const nam = Number(o.nam);
  const canChi = am && o.nam.length === 4 && nam >= NAM_MIN && nam <= NAM_MAX ? canChiYear(nam) : '';

  const doiChieu = (c: Chieu) => {
    if (c === chieu) return;
    const moi = nhapSauKhiDoiChieu(kq, c);
    if (moi) setNhap(moi);
    setChieu(c);
  };
  const sua = (k: keyof ONhap, t: string) => {
    const v = t.replace(/[^0-9]/g, '');
    setNhap((n) => ({ ...n, o: { ...n.o, [k]: v } }));
    return v;
  };

  return (
    <View>
      <Card style={{ marginTop: 12, padding: 12 }}>
        <View style={{ flexDirection: 'row', padding: 3, borderRadius: 999, backgroundColor: light.chip }}>
          {CHIEU.map((c) => {
            const on = c.id === chieu;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={c.nhan}
                accessibilityState={{ selected: on }}
                aria-selected={on}
                onPress={() => doiChieu(c.id)}
                style={{ flex: 1, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? light.accent : 'transparent' }}
              >
                <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={{ fontSize: 14, fontWeight: '600', color: on ? light.onAccent : light.chipText }}>
                  {c.ten}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <ONhapSo
            ten="Ngày"
            nhan={`Ngày ${lich}`}
            value={o.ngay}
            len={2}
            onChange={(t) => {
              if (goXong(sua('ngay', t), am ? 30 : 31)) thangRef.current?.focus();
            }}
            // gõ lại đúng số đang bôi đen thì không có onChangeText, nhảy ô ở đây; đợi phím gõ xong, không thì số rơi sang ô sau
            onKeyPress={(e) => {
              if (goLaiXong(e.nativeEvent.key, o.ngay, am ? 30 : 31)) setTimeout(() => thangRef.current?.focus(), 0);
            }}
          />
          <ONhapSo
            ref={thangRef}
            ten="Tháng"
            nhan={`Tháng ${lich}`}
            value={o.thang}
            len={2}
            onChange={(t) => {
              if (goXong(sua('thang', t), 12)) namRef.current?.focus();
            }}
            onKeyPress={(e) => {
              if (goLaiXong(e.nativeEvent.key, o.thang, 12)) setTimeout(() => namRef.current?.focus(), 0);
            }}
          />
          <ONhapSo
            ref={namRef}
            ten={canChi ? `Năm · ${canChi}` : 'Năm'}
            nhan={canChi ? `Năm ${lich}, năm ${canChi}` : `Năm ${lich}`}
            value={o.nam}
            len={4}
            flex={1.5}
            onChange={(t) => sua('nam', t)}
          />
        </View>

        {hoiNhuan && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: light.ink }}>Tháng {Number(o.thang)} nhuận</Text>
              <Text style={{ fontSize: 12, lineHeight: 17, color: light.soft, marginTop: 1 }}>
                Năm {canChi} có hai tháng {Number(o.thang)}. Bật nếu là tháng {Number(o.thang)} thứ hai.
              </Text>
            </View>
            <Switch
              accessibilityLabel={`Tháng ${Number(o.thang)} nhuận`}
              value={nhuan}
              onValueChange={(v) => setNhap((n) => ({ ...n, nhuan: v }))}
              trackColor={{ true: light.accent, false: '#CDBF9F' }}
              thumbColor="#FFFDF7"
            />
          </View>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: light.hairline, minHeight: 58 }}>
          <View accessibilityLiveRegion="polite" style={{ flex: 1 }}>
            {kq.ok ? (
              <>
                <Text style={{ fontFamily: 'serif', fontSize: 21, lineHeight: 28, fontWeight: '600', color: light.ink }}>
                  {am ? chuDuong(kq.duong) : chuAm(kq.am)}
                </Text>
                <Text style={{ fontSize: 13, color: light.soft, marginTop: 2 }}>
                  {am ? `Dương lịch · ${cach}` : `Âm lịch · ${thuTrongTuan(kq.duong)} · ${cach}`}
                </Text>
              </>
            ) : (
              <Text style={{ fontSize: 14, lineHeight: 20, color: light.danger, paddingTop: 4 }}>{kq.loi}</Text>
            )}
          </View>
          {cach !== 'hôm nay' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Về ngày hôm nay"
              hitSlop={8}
              onPress={() => setNhap(nhapHomNay(chieu, today))}
              style={{ minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: light.accent, justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: light.accentText }}>Hôm nay</Text>
            </Pressable>
          )}
        </View>
      </Card>
    </View>
  );
}

/** Ô số có chữ nhỏ ở góc trên ("Ngày", "Tháng", "Năm"). Chữ nhỏ không nhận chạm, chạm đâu trong ô cũng vào ô gõ. */
function ONhapSo({ ten, nhan, value, len, flex = 1, onChange, onKeyPress, ref }: {
  ten: string;
  nhan: string;
  value: string;
  len: number;
  flex?: number;
  onChange: (t: string) => void;
  onKeyPress?: (e: TextInputKeyPressEvent) => void;
  ref?: Ref<TextInputInstance>;
}) {
  return (
    <View style={{ flex, height: 58 }}>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChange}
        onKeyPress={onKeyPress}
        keyboardType="number-pad"
        maxLength={len}
        selectTextOnFocus
        accessibilityLabel={nhan}
        maxFontSizeMultiplier={1.3}
        style={{
          height: 58,
          paddingTop: 22,
          paddingBottom: 6,
          paddingHorizontal: 12,
          borderWidth: 1,
          borderColor: light.fieldBorder,
          borderRadius: 12,
          backgroundColor: light.field,
          color: light.ink,
          fontSize: 20,
          fontWeight: '600',
        }}
      />
      <View pointerEvents="none" style={{ position: 'absolute', top: 7, left: 13, right: 6 }}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 11, color: light.soft }}>
          {ten}
        </Text>
      </View>
    </View>
  );
}
