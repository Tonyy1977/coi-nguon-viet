import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, ScrollView, Text, View, useWindowDimensions, type ViewInstance } from 'react-native';
import { useBanPhimChe } from '@/components/banPhim';
import { MAU_THO, MoiTaoHoSo } from '@/components/taiKhoan/MoiTaoHoSo';
import { baoKhiXong, daChonKetQua, guiLamRo, huyViec, layTinhHinh, taiKetQua, viecChuaXong, xemViec } from '@/lib/lamRo/api';
import { cauCho, cauLoiViec, guiDuoc, loiLamRo, type TinhHinh, type ViecXem } from '@/lib/lamRo/thuan';
import { askPermission, diaChiNhanThongBao, rescheduleAll, trangThaiNhac, type TrangThaiNhac } from '@/lib/notify';
import { useStore } from '@/lib/store';
import { useTaiKhoan } from '@/lib/taiKhoan/TaiKhoan';
import { ACCENT, Btn, EDGE, FR, GOLD } from './ui';

type Buoc =
  | { k: 'tai' }
  | { k: 'san'; th: TinhHinh }
  | { k: 'gui' }
  | { k: 'cho'; v: ViecXem }
  | { k: 'xong'; v: ViecXem; uri: string }
  | { k: 'loi'; chu: string; thuLai: boolean };

/** Bước ứng với trạng thái một việc: xong thì tải ảnh kết quả về máy để so trước / sau. */
async function buocCuaViec(v: ViecXem): Promise<Buoc> {
  if (v.trang_thai === 'cho' || v.trang_thai === 'dang_sua') return { k: 'cho', v };
  if (v.trang_thai === 'xong') return { k: 'xong', v, uri: await taiKetQua(v) };
  if (v.trang_thai === 'loi') return { k: 'loi', chu: cauLoiViec(v.loi), thuLai: true };
  return { k: 'san', th: await layTinhHinh() };
}

/** Ảnh nhỏ khung 3:4 có nhãn (xem trước, trước / sau). */
function AnhNho({ src, nhan, rong }: { src: string | null; nhan: string; rong: number }) {
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ width: rong, height: rong / FR, borderRadius: 6, overflow: 'hidden', borderWidth: 2, borderColor: ACCENT, backgroundColor: '#150E0B' }}>
        {src ? <Image accessibilityLabel={nhan} source={{ uri: src }} style={{ width: '100%', height: '100%' }} /> : null}
      </View>
      <Text style={{ color: '#B8A48C', fontSize: 13, fontWeight: '600' }}>{nhan}</Text>
    </View>
  );
}

/**
 * Làm rõ ảnh thờ bằng AI (Khoa chốt 30/11/2026). Chưa có hồ sơ thì mời tạo ngay (Apple / Google / email). Có rồi thì báo còn
 * mấy lượt, gửi ảnh vào hàng đợi, chờ máy sửa ảnh làm (máy nghỉ thì nằm chờ), xong cho xem TRƯỚC / SAU rồi người dùng chọn:
 * dùng ảnh đã làm rõ hay giữ ảnh cũ. Không tự thay ảnh.
 * `anh`: ảnh thờ đã lưu (đóng màn khi đang chờ vẫn theo dõi được, mở bàn thờ là thấy); trống = ảnh chưa lưu, chờ tại đây.
 * `viecCo`: mở lại một việc đã gửi (từ thông báo / bàn thờ).
 */
export function LamRoAnh({
  mo,
  uri,
  anh,
  viecCo,
  veTrang,
  truocKhiRoiTrang,
  onDung,
  onDong,
}: {
  mo: boolean;
  uri: string | null;
  anh?: { id: string; ten: string } | null;
  viecCo?: string | null;
  veTrang: string;
  truocKhiRoiTrang?: () => void | Promise<void>;
  onDung: (uriMoi: string) => void;
  onDong: () => void;
}) {
  const { state } = useStore();
  const { sanSang, nguoi, taiLaiTinhHinh } = useTaiKhoan();
  const { width } = useWindowDimensions();
  const khung = useRef<ViewInstance>(null);
  const che = useBanPhimChe(khung, mo);
  const [buoc, setBuoc] = useState<Buoc>({ k: 'tai' });
  const [quyen, setQuyen] = useState<TrangThaiNhac | null>(null);
  const [baoDaBat, setBaoDaBat] = useState(false);
  const [dangChon, setDangChon] = useState(false);
  const daLuu = !!anh;

  // mỗi lần mở (hay đổi ảnh / việc): bắt đầu lại từ đầu. Đặt lại ngay khi vẽ, không trong effect (react.dev: "Adjusting some
  // state when a prop changes")
  const lanMo = mo ? `${anh?.id ?? ''}|${viecCo ?? ''}|${uri ? `${uri.length}:${uri.slice(-24)}` : ''}` : '';
  const [daMo, setDaMo] = useState('');
  if (lanMo !== daMo) {
    setDaMo(lanMo);
    if (mo) {
      setBuoc({ k: 'tai' });
      setDangChon(false);
      setBaoDaBat(false);
    }
  }

  // Đã đăng nhập: mở lại việc đang dở (của ảnh thờ này / từ thông báo), không có thì hỏi còn mấy lượt.
  const uid = nguoi?.id ?? null;
  const anhId = anh?.id ?? null;
  useEffect(() => {
    if (!mo || !uid || buoc.k !== 'tai') return;
    let song = true;
    (async () => {
      try {
        let id = viecCo ?? null;
        if (!id && anhId) id = (await viecChuaXong()).find((x) => x.anh_tho === anhId)?.id ?? null;
        const v = id ? await xemViec(id) : null;
        const b: Buoc = v ? await buocCuaViec(v) : { k: 'san', th: await layTinhHinh() };
        if (song) setBuoc(b);
      } catch (e) {
        if (song) setBuoc({ k: 'loi', chu: loiLamRo(e), thuLai: true });
      }
    })();
    return () => {
      song = false;
    };
  }, [mo, uid, buoc.k, viecCo, anhId]);

  // Xong / lỗi: cập nhật số lượt hiện ở mục Tôi.
  useEffect(() => {
    if (buoc.k === 'xong' || buoc.k === 'loi') void taiLaiTinhHinh();
  }, [buoc.k, taiLaiTinhHinh]);

  // Đang chờ: hỏi lại trạng thái (máy đang chạy: 3 giây một lần; máy nghỉ: 10 giây).
  const choId = buoc.k === 'cho' ? buoc.v.id : null;
  const mayNghi = buoc.k === 'cho' && !buoc.v.may_song;
  useEffect(() => {
    if (!mo || !choId) return;
    let song = true;
    const t = setInterval(
      () => {
        xemViec(choId)
          .then((v) => {
            if (!song || !v) return undefined;
            if (v.trang_thai === 'cho' || v.trang_thai === 'dang_sua') {
              setBuoc((b) => (b.k === 'cho' && b.v.id === v.id ? { k: 'cho', v } : b));
              return undefined;
            }
            return buocCuaViec(v).then((b) => {
              if (song) setBuoc(b);
            });
          })
          .catch(() => {}); // mạng chập chờn: lần sau hỏi lại
      },
      mayNghi ? 10000 : 3000,
    );
    return () => {
      song = false;
      clearInterval(t);
    };
  }, [mo, choId, mayNghi]);

  // Bản web: đang chờ mà máy này chưa bật thông báo thì có nút "Báo cho tôi khi xong".
  useEffect(() => {
    if (!mo || !choId) return;
    let song = true;
    trangThaiNhac()
      .then((q) => song && setQuyen(q))
      .catch(() => {});
    return () => {
      song = false;
    };
  }, [mo, choId]);

  async function gui() {
    if (!uri) return;
    setBuoc({ k: 'gui' });
    try {
      const bao = await diaChiNhanThongBao();
      const v = await guiLamRo(uri, anh?.id ?? null, bao);
      setBaoDaBat(!!bao);
      setBuoc({ k: 'cho', v });
      void taiLaiTinhHinh();
    } catch (e) {
      setBuoc({ k: 'loi', chu: loiLamRo(e), thuLai: true });
    }
  }

  function batBao(id: string) {
    // xin quyền ngay trong lúc bấm (Safari chỉ hỏi khi do người dùng bấm)
    askPermission()
      .then(async (ok) => {
        setQuyen(ok ? 'granted' : 'denied');
        if (!ok) return;
        await rescheduleAll(state); // đăng ký máy này với máy chủ nhắc
        const bao = await diaChiNhanThongBao();
        if (bao && (await baoKhiXong(id, bao))) setBaoDaBat(true);
      })
      .catch(() => {});
  }

  async function chon(dung: boolean) {
    if (buoc.k !== 'xong' || dangChon) return;
    setDangChon(true);
    await daChonKetQua(buoc.v.id).catch(() => {}); // không đánh dấu được thì máy sửa ảnh tự dọn sau 7 ngày
    if (dung) onDung(buoc.uri);
    else onDong();
  }

  function dong() {
    if (buoc.k === 'cho' && !daLuu) {
      const dangSua = buoc.v.trang_thai === 'dang_sua';
      Alert.alert(
        'Bỏ ảnh đang chờ?',
        dangSua
          ? 'Máy đang làm rõ ảnh này. Ảnh chưa lưu nên đóng màn là không xem được kết quả, mà vẫn tính một lượt.'
          : 'Ảnh này chưa lưu nên đóng màn là bỏ. Lượt chưa bị trừ.',
        [
          { text: 'Ở lại', style: 'cancel' },
          {
            text: 'Bỏ',
            style: 'destructive',
            onPress: () => {
              if (!dangSua) void huyViec(buoc.v.id).catch(() => false);
              onDong();
            },
          },
        ],
      );
      return;
    }
    onDong();
  }

  const huyCho = (id: string) => {
    huyViec(id)
      .then((ok) => (ok ? onDong() : undefined))
      .catch(() => {});
  };

  // vẽ
  const chuaHoSo = sanSang && !nguoi;
  const rongAnh = Math.min(170, (Math.min(width, 520) - 32 - 12) / 2);
  let noiDung;
  if (chuaHoSo) {
    noiDung = (
      <MoiTaoHoSo
        mau={MAU_THO}
        tieuDe="Làm rõ ảnh thờ bằng AI"
        loiMoi="Sửa ảnh bị bóng loá, nhoè, giữ nguyên khuôn mặt. Tạo hồ sơ để dùng: mỗi hồ sơ được làm rõ 10 ảnh miễn phí."
        veTrang={veTrang}
        truocKhiRoiTrang={truocKhiRoiTrang}
        onXong={() => setBuoc({ k: 'tai' })}
        onDeSau={onDong}
      />
    );
  } else if (!sanSang || buoc.k === 'tai' || buoc.k === 'gui') {
    noiDung = (
      <View style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
        <ActivityIndicator color={GOLD} size="large" />
        <Text style={{ color: '#B8A48C', fontSize: 15 }}>{buoc.k === 'gui' ? 'Đang gửi ảnh…' : 'Đang kiểm tra…'}</Text>
      </View>
    );
  } else if (buoc.k === 'san') {
    const g = guiDuoc(buoc.th, daLuu);
    noiDung = (
      <View style={{ gap: 12 }}>
        <Text style={{ color: GOLD, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Làm rõ ảnh thờ bằng AI</Text>
        <View style={{ alignItems: 'center' }}>
          <AnhNho src={uri} nhan={anh?.ten ?? 'Ảnh đang chọn'} rong={rongAnh} />
        </View>
        <Text style={{ color: '#F3E7D3', fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
          Sửa bóng loá, ảnh nhoè, giữ nguyên khuôn mặt. Xong bạn xem trước / sau rồi mới chọn, ảnh cũ không bị thay.
        </Text>
        <Text style={{ color: GOLD, fontSize: 15, fontWeight: '700', textAlign: 'center' }}>
          Còn {buoc.th.con_lai}/{buoc.th.tong} lượt miễn phí
        </Text>
        {!buoc.th.may_song && g.duoc && (
          <Text style={{ color: '#B8A48C', fontSize: 14, lineHeight: 20, textAlign: 'center' }}>
            Máy sửa ảnh đang nghỉ: ảnh sẽ nằm trong hàng chờ, máy mở lại sẽ tự làm rõ.
          </Text>
        )}
        {g.vi ? <Text style={{ color: '#FF9B85', fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{g.vi}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Để sau" onPress={onDong} />
          {g.duoc && <Btn title="Gửi làm rõ" onPress={() => void gui()} primary />}
        </View>
        <Text style={{ color: '#8A7A66', fontSize: 12, lineHeight: 17, textAlign: 'center' }}>
          Ảnh gửi lên chỉ nằm tạm để làm rõ, bạn chọn xong là xoá.
        </Text>
      </View>
    );
  } else if (buoc.k === 'cho') {
    const c = cauCho(buoc.v, daLuu);
    const id = buoc.v.id;
    noiDung = (
      <View style={{ gap: 12, alignItems: 'stretch' }}>
        <View style={{ alignItems: 'center', gap: 12, paddingTop: 8 }}>
          {buoc.v.may_song ? <ActivityIndicator color={GOLD} size="large" /> : null}
          <Text accessibilityLiveRegion="polite" style={{ color: GOLD, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
            {c.tieuDe}
          </Text>
          <Text style={{ color: '#F3E7D3', fontSize: 15, lineHeight: 22, textAlign: 'center' }}>{c.chiTiet}</Text>
        </View>
        {quyen === 'chua' && !baoDaBat && <Btn title="Báo cho tôi khi xong" onPress={() => batBao(id)} />}
        {baoDaBat && <Text style={{ color: '#B8A48C', fontSize: 13, textAlign: 'center' }}>Xong sẽ có thông báo trên máy này.</Text>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {buoc.v.trang_thai === 'cho' && <Btn title="Huỷ gửi" onPress={() => huyCho(id)} />}
          <Btn title="Đóng" onPress={dong} primary={daLuu} />
        </View>
      </View>
    );
  } else if (buoc.k === 'xong') {
    noiDung = (
      <View style={{ gap: 14 }}>
        <Text style={{ color: GOLD, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Ảnh đã làm rõ xong</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
          <AnhNho src={uri} nhan="Trước" rong={rongAnh} />
          <AnhNho src={buoc.uri} nhan="Sau (đã làm rõ)" rong={rongAnh} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Giữ ảnh cũ" onPress={() => void chon(false)} dim={dangChon} />
          <Btn title="Dùng ảnh đã làm rõ" onPress={() => void chon(true)} primary dim={dangChon} />
        </View>
      </View>
    );
  } else {
    noiDung = (
      <View style={{ gap: 14 }}>
        <Text style={{ color: GOLD, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Chưa làm rõ được</Text>
        <Text accessibilityLiveRegion="polite" style={{ color: '#F3E7D3', fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
          {buoc.chu}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Đóng" onPress={onDong} />
          {buoc.thuLai && <Btn title="Thử lại" onPress={() => setBuoc({ k: 'tai' })} primary />}
        </View>
      </View>
    );
  }

  return (
    <Modal visible={mo} transparent animationType="slide" onRequestClose={dong}>
      <View ref={khung} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)', paddingBottom: che }}>
        <View style={{ maxHeight: '92%', backgroundColor: '#201510', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1.5, borderColor: EDGE }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
            {noiDung}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
