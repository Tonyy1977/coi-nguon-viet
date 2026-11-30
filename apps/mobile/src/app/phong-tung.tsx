import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from '@/components/StatusBar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, Image, Modal, Platform, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/Pressable';
import { KinhView } from '@/components/KinhView';
import { LivePlayer } from '@/components/LivePlayer';
import { Actor, Play, S, SEATED_G, resetShot, seatedImg } from '@/components/phat-duong/Actor';
import { CrowdWalker, FADE_STEPS, G, GroupId, WalkerApi, ZBox, walkerSet } from '@/components/phat-duong/CrowdWalker';
import { ARRIVE, Track, advance, dirAt, lengthOf, pointAt, track } from '@/lib/phat-duong/traffic';
import { CROWD } from '@/lib/phat-duong/crowd';
import { CARPET, CUSH, DINH, FLOOR_BG, FLOOR_H, FLOOR_W, HALL_IMG, KINH, LIGHT_EXT, LIGHT_H, MAT_IMG, RING } from '@/components/phat-duong/art';
import { Censer } from '@/components/ban-tho3d/Censer';
import { BURN_MS, huongState } from '@/lib/huong';
import { TEMPLES } from '@/lib/mock';
import { phatDuongCua } from '@/lib/online';
import { AX, AY, Anim, CH, CHARS, CW } from '@/lib/phat-duong/anims';
import { CELL_H, PICK_DIST, SEN_ROW, Z_STEP, accel, linTimeAt, offSeat, profTimeAt, stageFit, videoScaleFor } from '@/lib/phat-duong/layout';
import { lanes } from '@/lib/phat-duong/lanes';
import { Dir, Pt, Seg, WALK, dirOf, hasTurns, opposite, planLegs } from '@/lib/phat-duong/plan';
import { COLS, CrowdChange, NhanVat, Occupant, ROWS, SEATS, SenSeats, crowdDiff, initialSen, mulberry32, seatFree, seatNear, tick } from '@/lib/presence';
import { useStore } from '@/lib/store';
import { dark } from '@/lib/theme';

const SEN_NAMES = ['Sen 1', 'Sen 2', 'Sen 3'];
/** Người quen được mời (mẫu): ngồi cố định ở Sen 2, hàng 2 chỗ thứ 2 từ trái, để thử "Ngồi cạnh". */
const FRIEND = { sen: 1, idx: 9, ten: 'Minh Tâm' };
const FRIEND_OCC: Occupant = { nv: 'chi', look: 1, ten: FRIEND.ten };
const AROUND_MS = 70; // ms mỗi khung khi quay người 180° sau khi lạy
const BOWS = 3; // lạy 3 lạy
// Rời chỗ: đứng bái 3 bái tại chỗ bằng clip bái, phát nhanh hơn clip gốc BAI_SPEED lần (1,5: mỗi khung 70 -> 47 ms, 3 bái ~7,5 giây)
const BAI_SPEED = 1.5;
const baiMs = (b: { dur: number }) => Math.round(b.dur / BAI_SPEED);
// Nhân vật chưa có clip bái: nhún nhẹ bằng đoạn đầu clip lạy (đứng chắp tay rồi hơi nhún xuống, chưa quỳ)
const STAND_BOW_TO = 6;
const STAND_BOW_MS = 80;
/** Người khác đi trọn đường cùng lúc tối đa ngần này; đông hơn thì người đến sau chờ tới lượt. */
const FULL_MAX = 3;
const TICK_MS = 33; // nhịp điều phối người đi
/** Chọn nệm: gửi "giữ chỗ" lên máy chủ, được rồi mới bắt đầu đi. Chưa nối máy chủ (dữ liệu giả): giả lập thời gian chờ trả lời. */
const CLAIM_MS = 400;
/** Còn bấy nhiêu thay đổi đang chờ tới lượt đi thì giả lập tạm ngưng cho người ra vào (bản thử). */
const PENDING_MAX = 2;
const TURN_MS_CROWD = 70; // ms mỗi khung khi người khác xoay người
/** Khung nghiêng (turnSit) của từng nhân vật nhìn sang phải hay trái. */
const CROWD_RIGHT = Object.fromEntries(Object.entries(CROWD).map(([k, v]) => [k, v.right])) as Record<NhanVat, boolean>;

/** Người khác đang đi trọn đường: trạng thái chạy (không phải state của React). */
type WalkerRT = {
  id: number;
  idx: number;
  char: NhanVat;
  api: WalkerApi | null;
  apiWait: Promise<WalkerApi>;
  setApi: (a: WalkerApi) => void;
  p: Pt; // chỗ chân hiện tại
  obstacle: boolean; // đang ở trên lối (người khác phải tránh)
  tr: Track | null; // đường đang đi
  s: number;
  v: number; // điểm thiết kế / ms
  onArrive: (() => void) | null;
  fade: { left: number; started: boolean } | null; // còn cách cuối đường `left` thì mờ dần (rời chỗ)
  g: GroupId; // khung đang hiện
  i: number;
  wd: number; // quãng đã bước (chọn khung bước)
  ghost: { g: GroupId; i: number; t: number } | null; // khung cũ đang mờ dần
  z: number;
  blockedBy: number | null;
  /** đã tách khỏi chỗ ngồi (người rời chỗ đã đứng dậy) */
  detached: boolean;
};
const HEAD = 50; // đỉnh đầu người ngồi cao hơn chỗ đặt chân chừng này (điểm thiết kế): khung tên hiện ngay trên

/**
 * Hương trên đỉnh (Khoa chốt 30/11/2026): bấm Thắp hương ở chân trang là cháy ngay 3 nén, cháy 3 phút (như bàn thờ), hết thì
 * bấm thắp lại. Hương của ai người nấy thấy: chỉ lưu trên máy, không gửi cho người khác; người trong sảnh (giả lập) không thắp.
 * Nhớ lúc thắp theo từng phòng trong lúc app còn mở: ra ngoài rồi vào lại trong 3 phút vẫn thấy hương đang cháy.
 */
const HUONG_PHONG = new Map<string, number>();

/** Đồng hồ cho hương đang cháy: chạy mỗi giây tới lúc tàn rồi thôi. Để riêng trong từng phần nhỏ, không vẽ lại cả sảnh mỗi giây. */
function useDongHoHuong(litAt: number | null) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (litAt === null) return;
    let id: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      const n = Date.now();
      setNow(n);
      if (n - litAt >= BURN_MS && id) clearInterval(id);
    };
    const t0 = setTimeout(tick, 0);
    id = setInterval(tick, 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(id);
    };
  }, [litAt]);
  // vừa thắp, đồng hồ chưa kịp chạy: coi như mới thắp
  return litAt === null ? 0 : Math.max(now, litAt);
}

/** Ba nén hương cắm giữa miệng đỉnh (toạ độ sảnh, điểm thiết kế): ngắn dần, đầu hương đỏ lóe, khói bay lên. */
function HuongTrenDinh({ litAt, cx, cy, live }: { litAt: number | null; cx: number; cy: number; live: boolean }) {
  const now = useDongHoHuong(litAt);
  if (litAt === null) return null;
  const st = huongState(litAt, now);
  if (st.phase !== 'burning') return null;
  // nén mảnh (k 0,45: thân ~1,1 điểm màn hình), khói hạt to hơn cho liền thành dải như hình mẫu
  return <Censer state={st} cx={cx} cy={cy} len={DINH.len} spread={DINH.spread} k={0.45} smokeK={0.95} smokeColor="#F4EBDD" smokeAlpha={0.24} smokeH={56} live={live} />;
}

/** Nút Thắp hương ở chân trang: chưa thắp / cháy hết thì thắp, đang cháy thì hiện thời gian còn lại. */
function NutThapHuong({ litAt, onThap, onDangChay }: { litAt: number | null; onThap: () => void; onDangChay: (conMs: number) => void }) {
  const now = useDongHoHuong(litAt);
  const st = huongState(litAt, now);
  const dang = st.phase === 'burning';
  const con = litAt === null ? 0 : Math.max(0, litAt + BURN_MS - now);
  const giay = Math.ceil(con / 1000);
  const nhan = dang ? `Còn ${Math.floor(giay / 60)}:${String(giay % 60).padStart(2, '0')}` : st.phase === 'ash' ? 'Thắp lại' : 'Thắp hương';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dang ? `Hương đang cháy, còn ${Math.ceil(con / 60000)} phút` : st.phase === 'ash' ? 'Thắp lại hương' : 'Thắp hương'}
      onPress={() => (dang ? onDangChay(con) : onThap())}
      style={{
        flex: 1,
        minHeight: 56,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        backgroundColor: dang ? dark.surface2 : dark.accent,
      }}
    >
      <Icon name="incense" size={22} color={dang ? dark.accent : dark.onAccent} />
      <Text style={{ fontSize: 11, fontWeight: '600', color: dang ? dark.accent : dark.onAccent, fontVariant: ['tabular-nums'] }}>{nhan}</Text>
    </Pressable>
  );
}

export default function PhongTung() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id?: string }>();
  // id 'online' là Phật đường online (phòng chung, src/lib/online.ts); còn lại là Phật đường của chùa
  const t = phatDuongCua(id, TEMPLES);
  const { state, patch, tenPhatDuong } = useStore();
  // hương của mình trên đỉnh: lúc thắp (null: chưa thắp)
  const [huongLuc, setHuongLuc] = useState<number | null>(() => HUONG_PHONG.get(t.id) ?? null);
  const thapHuong = () => {
    const n = Date.now();
    HUONG_PHONG.set(t.id, n);
    setHuongLuc(n);
  };
  // nhân vật của mình theo cách xưng hô đã chọn; mình luôn mặc áo gốc
  const myChar: NhanVat = state.profile.xungHo ?? 'anh';
  const meOcc: Occupant = useMemo(() => ({ nv: myChar, look: 0, ten: tenPhatDuong }), [myChar, tenPhatDuong]);
  const meRef = useRef(myChar);
  meRef.current = myChar;

  const rngRef = useRef(mulberry32(20261118));
  const [sens, setSens] = useState<SenSeats[]>(() => {
    const rng = rngRef.current;
    const all = [initialSen(0, rng), initialSen(1, rng), initialSen(2, rng)];
    all[FRIEND.sen][FRIEND.idx] = FRIEND_OCC;
    return all;
  });
  const [sen, setSen] = useState(1);
  const [mySeat, setMySeat] = useState<{ sen: number; idx: number } | null>(null);
  const [picked, setPicked] = useState<{ sen: number; idx: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState<'hall' | 'kinh'>('hall');

  // ---- Sân khấu (dưới hai tab tới thanh nút dưới): mỗi lần mở, đo vùng này rồi co giãn đều cả sảnh (k) cho vừa khít,
  // không méo, không phải cuộn. Trên cùng là ảnh trang trí (bậc thềm, đèn lồng, chậu sen) và hàng nút Sen. ----
  const [box, setBox] = useState({ w: 0, h: 0 });
  const ready = box.w > 0 && box.h > 0;
  const { k, L, decor, floorTop } = useMemo(() => stageFit(ready ? box.w : 390, ready ? box.h : 480), [ready, box.w, box.h]);
  const Wd = L.W, roomH = L.roomH; // sân khấu tính bằng điểm thiết kế
  const LN = useMemo(() => lanes(L), [L]);
  // máy màn thấp: thu khung phát lại (vẫn 16:9, nằm giữa) cho sảnh đủ lớn, như các app xem trực tiếp hay làm
  const [vScale, setVScale] = useState(1);
  const vScaleRef = useRef(1);

  // Lời nhắc ngắn hiện vài giây ở cuối sảnh (vd. đang ngồi mà chạm chỗ khác)
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showHint = (text: string, ms = 2800) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(text);
    hintTimer.current = setTimeout(() => setHint(null), ms);
  };

  // ---- Người đi (chép từ bản thử Phatduong3D) ----
  const [walker, setWalker] = useState<{ sen: number } | null>(null);
  const walkerSync = useRef<{ sen: number } | null>(null);
  walkerSync.current = walker;
  /** Avatar đang đi để làm gì: vào chỗ (lạy rồi về nệm), đang ngồi lên lạy rồi về, hay rời chỗ ra cửa. */
  const walkKind = useRef<'vao' | 'lay' | 'ra' | null>(null);
  /** Câu báo khi bấm vào nệm, thảm lạy, Ngồi cạnh hay đổi Sen lúc avatar còn đang đi (không im lặng bỏ qua). */
  const dangDi = () => (walkKind.current === 'ra' ? 'Bạn đang ra cửa, chờ chút rồi chọn chỗ mới nhé.' : 'Bạn đang lên lạy Phật, chờ về ngồi xong nhé.');
  const [arriving, setArriving] = useState<{ sen: number; idx: number } | null>(null);
  /** Nệm của mình đang để cuốn kinh giữ chỗ (mình đang đi lên lạy, chưa về tới nệm). */
  const [held, setHeld] = useState<{ sen: number; idx: number } | null>(null);
  /** Đang chờ máy chủ xác nhận giữ chỗ (vòng vàng hiện trên nệm vừa chạm, chưa đi). */
  const [claiming, setClaiming] = useState<{ sen: number; idx: number } | null>(null);
  const claimingRef = useRef(false);
  const [play, setPlay] = useState<Play>({ name: 'walkDown', mode: 'still', k: 0 });
  // lớp vẽ của mình: tầng (giữa hai hàng nào) theo các mốc lúc đi, cộng toạ độ chân ước lượng (để xếp đúng trước / sau
  // người khác đang đi cùng tầng); đổi lớp chỉ vẽ lại khung bọc ZBox
  const meBand = useRef(2 * ROWS);
  const meY = useRef(0);
  const meZNow = useRef(-1);
  const meZSet = useRef<((z: number) => void) | null>(null);
  const applyMeZ = () => {
    const z = meBand.current * Z_STEP + Math.min(Z_STEP - 1, Math.max(1, Math.round(meY.current)));
    if (z === meZNow.current) return;
    meZNow.current = z;
    meZSet.current?.(z);
  };
  /** Đặt tầng theo chỗ chân y (biết chắc chỗ đứng). */
  const setMeAt = (y: number) => {
    meBand.current = LRef.current.zFor(y);
    meY.current = y;
    applyMeZ();
  };
  /** Đổi tầng lúc chân bước qua mép một hàng (mốc tính sẵn theo đường đi). */
  const setMeBand = (band: number) => {
    meBand.current = band;
    applyMeZ();
  };
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  // Người đi gồm vài trăm khung hình nạp sẵn (để đổi động tác không chớp). Gắn sau khi sảnh đã hiện chừng 1 giây
  // để sàn, thảm, nệm lạy, ảnh trang trí và người ngồi được nạp trước; bấm đi sớm hơn thì gắn ngay.
  const [actorOn, setActorOn] = useState(false);
  const alive = useRef(true);
  const keyRef = useRef(0);
  const doneRef = useRef<() => void>(() => {});
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // ---- Người khác ra vào: chỉ hiện ở chỗ ngồi (không vẽ đi lại). Vào thì xoay lưng ngồi xuống, ra thì đứng dậy quay mặt ra rồi mờ đi. ----
  /** Người khác ra / vào chỗ. Ai cũng đi trọn đường; đang đủ FULL_MAX người đi thì chờ tới lượt (`pending`): người vào
   *  thì chỗ vẫn trống, người ra thì vẫn ngồi đó tới lúc được đi. */
  /** `up`: người rời chỗ đã đứng dậy (ảnh ngồi thôi hiện) nhưng chưa bước khỏi nệm, nệm vẫn giữ; `atSeat`: người vào đã tới nệm
   *  (cầm cuốn kinh lên, xoay lưng ngồi xuống). */
  type Trans = CrowdChange & { sen: number; id: number; turnFlip: boolean; pending: boolean; up?: boolean; atSeat?: boolean };
  const [trans, setTrans] = useState<Record<number, Trans>>({});
  const sensRef = useRef(sens);
  sensRef.current = sens;
  const senRef = useRef(sen);
  senRef.current = sen;
  const transRef = useRef(trans);
  transRef.current = trans;
  /** Người khác đang đi trọn đường (theo id): vẽ riêng, không theo chỗ ngồi; người rời chỗ thì tách khỏi chỗ ngay lúc đứng dậy
   *  (chỗ trống lại cho người khác, kể cả mình), người vào thì vẫn gắn với chỗ tới lúc ngồi xong. */
  const [fulls, setFulls] = useState<Record<number, Trans>>({});
  const fullsRef = useRef(fulls);
  fullsRef.current = fulls;
  const transId = useRef(0);
  const meOccRef = useRef(meOcc);
  meOccRef.current = meOcc;
  const LRef = useRef(L);
  LRef.current = L;
  /** Thay đổi đang chờ tới lượt đi (theo thứ tự tới trước đi trước), chỉ của Sen đang xem. */
  const pendingRef = useRef<Trans[]>([]);
  /** Ghi các thay đổi chỗ ngồi của Sen đang xem thành người đi trọn đường. Gọi cùng lúc với setSens để hai việc vẽ chung một lần.
   *  Đang đủ FULL_MAX người đi thì người mới chờ tới lượt (pump). */
  const queueCrowd = (prev: SenSeats[], next: SenSeats[]) => {
    const s = senRef.current;
    const ch = crowdDiff(prev[s], next[s], [meOccRef.current]);
    if (!ch.length) return;
    const cur = transRef.current;
    const add: Record<number, Trans> = {};
    // người còn gắn với chỗ này (vào chưa ngồi xong / ra chưa đứng dậy) mà chỗ lại đổi người: thôi vẽ người đó
    for (const c of ch) if (cur[c.idx]) killFull(cur[c.idx].id);
    for (const c of ch) {
      const side = LRef.current.sideOf(c.idx);
      // khung nghiêng phải nhìn theo hướng đi lúc tới / rời chỗ: vào thì đi ra xa lối giữa, ra thì đi về phía lối giữa
      const walkRight = c.dir === 'in' ? side > 0 : side < 0;
      const tr: Trans = { ...c, sen: s, id: ++transId.current, turnFlip: walkRight !== CROWD_RIGHT[c.occ.nv], pending: true };
      add[c.idx] = tr;
      pendingRef.current.push(tr);
    }
    transRef.current = { ...transRef.current, ...add };
    setTrans((t) => ({ ...t, ...add }));
    pump();
  };
  /** Còn chỗ (dưới FULL_MAX người đang đi) thì cho người chờ lâu nhất bắt đầu đi. */
  function pump() {
    while (Object.keys(fullsRef.current).length < FULL_MAX && pendingRef.current.length) {
      const tr0 = pendingRef.current.shift()!;
      if (tr0.sen !== senRef.current || transRef.current[tr0.idx]?.id !== tr0.id) continue; // đã bị thay / đổi Sen
      const tr = { ...tr0, pending: false };
      transRef.current = { ...transRef.current, [tr.idx]: tr };
      setTrans((t) => (t[tr.idx]?.id === tr.id ? { ...t, [tr.idx]: tr } : t));
      fullsRef.current = { ...fullsRef.current, [tr.id]: tr };
      setFulls((f) => ({ ...f, [tr.id]: tr }));
      startFull(tr);
    }
  }
  const dropTrans = (idx: number) => {
    const tr = transRef.current[idx];
    if (!tr) return;
    const w = walkersRT.current.get(tr.id);
    // người đang rời chỗ này: tách khỏi chỗ, nhả nệm, cứ đi tiếp (không biến mất); còn lại thì thôi vẽ
    if (w && tr.dir === 'out') {
      detachW(w);
      releaseW(w);
    } else killFull(tr.id);
  };

  // ---- Người khác đi trọn đường: kịch bản từng người + bộ điều phối (mỗi nhịp bước tới nếu không chạm người phía trước) ----
  const walkersRT = useRef(new Map<number, WalkerRT>());
  /** Chỗ lạy đang có người khác dùng (chỗ giữa 0 luôn dành cho mình). */
  const spotsRef = useRef(new Map<number, number>());
  const aliveW = (w: WalkerRT) =>
    walkersRT.current.get(w.id) === w && !!fullsRef.current[w.id] && (w.detached || transRef.current[w.idx]?.id === w.id);
  /** Thôi vẽ hẳn người đi trọn đường id (cùng một lần vẽ: bỏ khỏi danh sách người đi và khỏi chỗ ngồi nếu còn gắn). */
  function killFull(id: number) {
    const w = walkersRT.current.get(id);
    walkersRT.current.delete(id);
    pendingRef.current = pendingRef.current.filter((o) => o.id !== id);
    if (fullsRef.current[id]) {
      const { [id]: _gone, ...rest } = fullsRef.current;
      fullsRef.current = rest;
    }
    setFulls((f) => {
      if (!f[id]) return f;
      const n = { ...f };
      delete n[id];
      return n;
    });
    const idx = w?.idx ?? Object.values(transRef.current).find((o) => o.id === id)?.idx;
    if (idx !== undefined) {
      if (transRef.current[idx]?.id === id) {
        const { [idx]: _t, ...rest } = transRef.current;
        transRef.current = rest;
      }
      setTrans((t) => {
        if (t[idx]?.id !== id) return t;
        const n = { ...t };
        delete n[idx];
        return n;
      });
    }
    pump(); // có chỗ trống: người chờ tới lượt đi
  }
  /** Sửa vài cờ của thay đổi đang gắn với chỗ của người này (nếu chỗ còn gắn với người này). */
  function markTrans(w: WalkerRT, patch: Partial<Trans>) {
    const cur = transRef.current[w.idx];
    if (cur?.id !== w.id) return;
    transRef.current = { ...transRef.current, [w.idx]: { ...cur, ...patch } };
    setTrans((t) => (t[w.idx]?.id === w.id ? { ...t, [w.idx]: { ...t[w.idx], ...patch } } : t));
  }
  /** Người rời chỗ vừa đứng dậy: ảnh ngồi thôi hiện (khung đứng dậy hiện thay), người này đi tự do; nệm vẫn giữ tới khi
   *  bái xong và bước khỏi nệm vài bước (releaseW). */
  function detachW(w: WalkerRT) {
    if (w.detached) return;
    w.detached = true;
    markTrans(w, { up: true });
  }
  /** Người rời chỗ đã bước khỏi nệm (FREE_DIST): nệm trống lại, người khác (kể cả mình) chọn được ngay. */
  function releaseW(w: WalkerRT) {
    if (transRef.current[w.idx]?.id === w.id) {
      const { [w.idx]: _t, ...rest } = transRef.current;
      transRef.current = rest;
    }
    setTrans((t) => {
      if (t[w.idx]?.id !== w.id) return t;
      const n = { ...t };
      delete n[w.idx];
      return n;
    });
  }
  const waitMs = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
  const animTo = (v: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.quad)) =>
    new Promise<void>((res) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: true }).start(() => res()));
  function wshow(w: WalkerRT, g: GroupId, i: number) {
    w.g = g;
    w.i = i;
    w.api?.show(w.ghost ? { g, i, gg: w.ghost.g, gi: w.ghost.i, gt: w.ghost.t } : { g, i });
  }
  /** Hòa mờ từ khung đang hiện sang khung (g, i): khung cũ mờ dần phía trên trong FADE_STEPS x 40 ms. */
  async function wcross(w: WalkerRT, g: GroupId, i: number) {
    w.ghost = { g: w.g, i: w.i, t: 0 };
    wshow(w, g, i);
    for (let t = 1; t <= FADE_STEPS; t++) {
      await waitMs(40);
      if (!aliveW(w)) return;
      w.ghost = t < FADE_STEPS && w.ghost ? { ...w.ghost, t } : null;
      wshow(w, w.g, w.i);
    }
  }
  /** Chạy khung của nhóm g từ `from` tới `to` (cả hai đầu), mỗi khung `ms` (khung đang hiện sẵn thì không chờ).
   *  `first`: chạy cùng lúc với khung đầu tiên khác khung đang hiện (cùng một lần vẽ). */
  async function wplay(w: WalkerRT, g: GroupId, from: number, to: number, ms: number, first?: () => void) {
    const d = to >= from ? 1 : -1;
    let called = false;
    for (let i = from; d > 0 ? i <= to : i >= to; i += d) {
      if (w.g === g && w.i === i) continue;
      await waitMs(ms);
      if (!aliveW(w)) return;
      if (!called) {
        called = true;
        first?.();
      }
      wshow(w, g, i);
    }
  }
  /** Giao đường cho bộ điều phối; xong khi tới cuối đường. `fadeLeft`: còn cách cuối đường bấy nhiêu thì mờ dần. */
  function wwalk(w: WalkerRT, pts: Pt[], fadeLeft?: number) {
    return new Promise<void>((res) => {
      w.tr = track(pts);
      w.s = 0;
      w.fade = fadeLeft !== undefined ? { left: fadeLeft, started: false } : null;
      w.onArrive = res;
    });
  }
  function takeSpot(side: -1 | 1, id: number) {
    for (const [j, owner] of spotsRef.current) {
      const o = walkersRT.current.get(owner);
      if (!o || !aliveW(o)) spotsRef.current.delete(j); // người giữ chỗ đã đi mất
    }
    for (const j of [side, 2 * side]) {
      if (!spotsRef.current.has(j)) {
        spotsRef.current.set(j, id);
        return j;
      }
    }
    return null;
  }
  /** Khởi chạy một người đi trọn đường (vào: từ cửa lên lạy rồi về chỗ; ra: bái tại chỗ rồi ra cửa).
   *  Nhóm khung nào sắp dùng thì gắn trước (need, không chờ), lúc dùng thì chờ nạp xong; dùng xong thì gỡ (drop) cho nhẹ máy. */
  function startFull(tr: Trans) {
    const Lc = LRef.current;
    let setApi: (a: WalkerApi) => void = () => {};
    const apiWait = new Promise<WalkerApi>((res) => (setApi = res));
    const set = walkerSet(tr.occ.nv, tr.occ.look);
    const c = CHARS[tr.occ.nv];
    const w: WalkerRT = {
      id: tr.id,
      idx: tr.idx,
      char: tr.occ.nv,
      api: null,
      apiWait,
      setApi: (a) => {
        w.api = a;
        setApi(a);
      },
      p: tr.dir === 'in' ? Lc.outside(Lc.ax) : Lc.seatFoot(tr.idx),
      obstacle: false,
      tr: null,
      s: 0,
      v: c.speed * c.scale,
      onArrive: null,
      fade: null,
      g: tr.dir === 'in' ? G.up : G.seat,
      i: tr.dir === 'in' ? c.walkUp.loop[0] : set.seat.length - 1,
      wd: 0,
      ghost: null,
      z: 0,
      blockedBy: null,
      detached: false,
    };
    walkersRT.current.set(w.id, w);
    void (async () => {
      const api = await apiWait;
      w.z = Lc.zAt(w.p.y);
      api.setZ(w.z);
      const L2 = LRef.current;
      const LN2 = lanes(L2);
      const side = L2.sideOf(w.idx);
      const nTurn = set.turn.length, nSeat = set.seat.length, sitDur = c.turnSit.dur;
      const WALK_DOWN = [G.down, G.side, G.sideL];
      if (tr.dir === 'in') {
        // vào: từ ngoài cửa (dưới mép sảnh, hiện dần từ đầu xuống) đi lên làn giữa tới chỗ chờ dưới thảm lạy
        const toSpot = side < 0 ? G.sideL : G.side;
        await api.need([G.up, toSpot]);
        if (!aliveW(w)) return;
        void api.need([G.bow]);
        w.obstacle = true;
        await wwalk(w, LN2.doorToQueue());
        if (!aliveW(w)) return;
        // chờ chỗ lạy bên khối nệm của mình (2 chỗ mỗi bên)
        let j = takeSpot(side, w.id);
        while (j === null) {
          await waitMs(250);
          if (!aliveW(w)) return;
          j = takeSpot(side, w.id);
        }
        await wwalk(w, LN2.queueToSpot(j));
        if (!aliveW(w)) return;
        // lạy 3 lạy, quay người lại
        void animTo(api.shade, 0, 220);
        await api.need([G.bow]);
        await wcross(w, G.bow, 0);
        api.drop([G.up, toSpot]);
        void api.need([G.turn]);
        for (let k = 0; k < BOWS; k++) {
          if (k === BOWS - 1) void api.need(WALK_DOWN);
          await wplay(w, G.bow, 0, c.bow.loop[1] - 1, c.bow.dur);
        }
        if (!aliveW(w)) return;
        await api.need([G.turn]);
        await wcross(w, G.turn, nTurn - 1);
        api.drop([G.bow]);
        await wplay(w, G.turn, nTurn - 1, 0, TURN_MS_CROWD);
        if (!aliveW(w)) return;
        spotsRef.current.delete(j);
        // xuống làn bên, vào làn sát lưng dãy, bước chéo lên nệm
        await api.need(WALK_DOWN);
        void api.need([G.seat]);
        void animTo(api.shade, 1, 220);
        await wwalk(w, LN2.spotToSeat(j, w.idx));
        if (!aliveW(w)) return;
        // tới chỗ: cầm cuốn kinh lên, quay nghiêng theo hướng đi, xoay lưng rồi ngồi xuống (thu về cỡ người ngồi)
        markTrans(w, { atSeat: true });
        w.obstacle = false;
        void animTo(api.shade, 0, 220);
        await api.need([G.turn, G.seat]);
        await wcross(w, G.turn, set.prof);
        api.drop(WALK_DOWN);
        await wplay(w, G.turn, set.prof, nTurn - 1, TURN_MS_CROWD);
        void animTo(api.grow, SEATED_G, (nSeat - 1) * sitDur);
        await wplay(w, G.seat, 0, nSeat - 1, sitDur);
      } else {
        // ra: khung ngồi trùng ảnh người ngồi bên dưới; giữ một chút rồi đứng dậy (ẩn ảnh bên dưới đúng lúc bắt đầu đứng)
        const toAisle = side < 0 ? G.side : G.sideL;
        await api.need([G.seat, c.bai ? G.bai : G.bow, G.turn]);
        if (!aliveW(w)) return;
        void api.need([G.down, toAisle]);
        await waitMs(250);
        if (!aliveW(w)) return;
        await wplay(w, G.seat, nSeat - 1, 0, sitDur, () => {
          detachW(w); // ảnh người ngồi bên dưới thôi hiện đúng lúc khung đứng dậy đầu tiên hiện
          void animTo(api.grow, 1, (nSeat - 2) * sitDur);
        });
        // bái 3 bái tại chỗ (clip bái: chắp tay, 2 lần cúi xuống rồi phát ngược lên, lần cuối chạy tới hết: đứng lên, buông tay)
        const B = c.bai;
        if (B) {
          await wcross(w, G.bai, 0);
          api.drop([G.seat]);
          const bm = baiMs(B);
          await wplay(w, G.bai, 0, B.bowFrom, bm);
          for (let k = 0; k < BOWS - 1; k++) {
            await wplay(w, G.bai, B.bowFrom, B.bowPeak, bm);
            await waitMs(bm * 2); // dừng một chút lúc cúi sâu nhất
            await wplay(w, G.bai, B.bowPeak, B.bowFrom, bm);
          }
          await wplay(w, G.bai, B.bowFrom, set.bai.length - 1, bm);
        } else {
          await wcross(w, G.bow, 0);
          api.drop([G.seat]);
          for (let k = 0; k < BOWS; k++) {
            await wplay(w, G.bow, 0, STAND_BOW_TO, STAND_BOW_MS);
            await wplay(w, G.bow, STAND_BOW_TO, 0, STAND_BOW_MS);
          }
        }
        // quay nghiêng về phía lối giữa rồi đi: bước chéo xuống làn giữa hai dãy, ra làn bên, ra khỏi cửa
        await wcross(w, G.turn, nTurn - 1);
        api.drop([G.bai, G.bow]);
        await wplay(w, G.turn, nTurn - 1, set.prof, TURN_MS_CROWD);
        if (!aliveW(w)) return;
        await api.need([G.down, toAisle]);
        w.obstacle = true;
        void animTo(api.shade, 1, 220);
        setTimeout(() => api.drop([G.turn]), 600); // khung nghiêng còn mờ dần lúc bắt đầu bước
        await wwalk(w, LN2.seatToDoor(w.idx)); // đi quá mép dưới sảnh tới khi khuất hẳn cả đầu
      }
      if (!aliveW(w)) return;
      killFull(w.id); // người vào: cùng lần vẽ ảnh người ngồi hiện lại
    })();
  }

  // ---- Vị trí avatar của mình theo thời gian (người khác tránh): ghi lại từng chặng lúc đi ----
  const meSeg = useRef<{ t0: number; tr: Track; ms: number } | null>(null);
  const meHold = useRef<Pt | null>(null);
  const mySeatSync = useRef(mySeat);
  mySeatSync.current = mySeat;
  const mePos = (now: number): Pt | null => {
    if (!walkerSync.current || walkerSync.current.sen !== senRef.current) return null;
    const m = meSeg.current;
    if (m) return pointAt(m.tr, lengthOf(m.tr) * Math.min(1, Math.max(0, (now - m.t0) / Math.max(1, m.ms))));
    const h = meHold.current, ms = mySeatSync.current;
    if (h && ms && ms.sen === senRef.current) {
      const f = LRef.current.seatFoot(ms.idx);
      if (Math.hypot(f.x - h.x, f.y - h.y) < 1) return null; // đang ngồi trên nệm của mình: không vướng lối
    }
    return h;
  };

  // Bộ điều phối: mỗi nhịp, ai đang đi thì bước tới nếu chỗ mới không quá gần người phía trước (kể cả avatar của mình).
  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(80, now - last);
      last = now;
      const all = [...walkersRT.current.values()].filter((w) => w.api);
      if (!all.length) return;
      const me = mePos(now);
      if (me) {
        // lớp vẽ của mình: xếp đúng trước / sau người khác đang đi cùng tầng
        meY.current = me.y;
        applyMeZ();
      }
      const Lc = LRef.current;
      /** Có ai (trực tiếp hay qua một chuỗi người chờ nhau) đang chờ `target` không, bắt đầu từ `from`. */
      const waitsFor = (from: WalkerRT, target: number) => {
        let cur: WalkerRT | undefined = from;
        for (let k = 0; k < 6 && cur; k++) {
          const nx: number | null = cur.blockedBy;
          if (nx === null || nx < 0) return false;
          if (nx === target) return true;
          cur = walkersRT.current.get(nx);
        }
        return false;
      };
      for (const w of all.sort((a, b) => a.id - b.id)) {
        if (!aliveW(w)) {
          walkersRT.current.delete(w.id); // bị thay bằng hoạt ảnh khác của cùng chỗ
          continue;
        }
        if (!w.tr || !w.onArrive || !w.api) {
          w.blockedBy = null; // đang đứng (lạy, chờ chỗ lạy, ngồi...): không chờ ai
          continue;
        }
        const ob: { id: number; p: Pt }[] = [];
        for (const o of all) {
          if (o === w || !o.obstacle) continue;
          // người kia (hay cả một vòng người) đang chờ mình mà mình tới trước: mình cứ đi, khỏi chờ nhau mãi
          if (w.id < o.id && waitsFor(o, w.id)) continue;
          ob.push({ id: o.id, p: o.p });
        }
        if (me) ob.push({ id: -1, p: me });
        // hai người cùng bắt đầu ở một chỗ (cùng vào cửa): người tới sau đợi người kia đi trước
        if (w.s === 0 && ob.some((o) => o.id < w.id && Math.hypot(o.p.x - w.p.x, o.p.y - w.p.y) < 6)) continue;
        const s0 = w.s;
        const s1 = advance(w.tr, s0, w.v, dt, ob.map((o) => o.p));
        const p = pointAt(w.tr, s1);
        w.blockedBy = null;
        if (s1 - s0 < Math.min(w.v * dt, lengthOf(w.tr) - s0) * 0.5) {
          // bị chặn: nhớ ai chặn (gần nhất phía trước) để hai người không chờ nhau mãi
          const u = dirAt(w.tr, s0);
          let best = Infinity;
          for (const o of ob) {
            const along = (o.p.x - w.p.x) * u.x + (o.p.y - w.p.y) * u.y;
            const d = Math.hypot(o.p.x - w.p.x, o.p.y - w.p.y);
            if (along > 0 && d < best) {
              best = d;
              w.blockedBy = o.id;
            }
          }
        }
        w.s = s1;
        w.p = p;
        w.api.pos.setValue(p);
        // người rời chỗ đã bước khỏi nệm vài bước: nệm trống lại ngay; người vào sắp bước lên nệm: cầm cuốn kinh lên
        const mt = transRef.current[w.idx];
        if (mt?.id === w.id) {
          const f = Lc.seatFoot(w.idx);
          if (w.detached && offSeat(f, p)) releaseW(w);
          else if (mt.dir === 'in' && !mt.atSeat && Math.hypot(p.x - f.x, p.y - f.y) < PICK_DIST) markTrans(w, { atSeat: true });
        }
        // khung bước theo hướng đi và quãng đã bước; đổi hướng thì hòa mờ sang nhóm khung mới
        const u = dirAt(w.tr, Math.min(s1, lengthOf(w.tr) - 0.01));
        const c = CHARS[w.char];
        // đi chéo (bước lên / xuống nệm, sang chỗ lạy) thì đi nghiêng như avatar của mình; chỉ đi gần thẳng lên / xuống mới quay mặt / lưng
        const g: GroupId = Math.abs(u.y) >= 1.5 * Math.abs(u.x) ? (u.y < 0 ? G.up : G.down) : u.x > 0 ? G.side : G.sideL;
        const a = g === G.up ? c.walkUp : g === G.down ? c.walkDown : c.walkRight;
        w.wd += s1 - s0;
        const span = a.loop[1] - a.loop[0];
        const fi = a.loop[0] + (Math.floor(w.wd / Math.max(0.01, w.v * a.dur)) % span);
        if (g !== w.g && !w.ghost) w.ghost = { g: w.g, i: w.i, t: 0 };
        if (w.ghost) {
          w.ghost.t += 1;
          if (w.ghost.t >= FADE_STEPS) w.ghost = null;
        }
        if (g !== w.g || fi !== w.i || w.ghost) wshow(w, g, fi);
        const z = Lc.zAt(p.y); // người thấp hơn (gần mắt nhìn hơn) vẽ đè lên người cao hơn
        if (z !== w.z) {
          w.z = z;
          w.api.setZ(z);
        }
        const len = lengthOf(w.tr);
        if (w.fade && !w.fade.started && len - s1 <= w.fade.left) {
          w.fade.started = true;
          void animTo(w.api.op, 0, Math.max(200, (len - s1) / w.v), Easing.linear);
        }
        if (len - s1 < ARRIVE) {
          const done = w.onArrive;
          w.onArrive = null;
          w.tr = null;
          done();
        }
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // đổi Sen thì bỏ các hoạt ảnh của Sen cũ (lúc vẽ cũng chỉ vẽ hoạt ảnh đúng Sen đang xem)
  useEffect(() => {
    walkersRT.current.clear();
    spotsRef.current.clear();
    pendingRef.current = [];
    fullsRef.current = {};
    setFulls({});
    transRef.current = {};
    setTrans({});
  }, [sen]);

  // Giả lập người ra vào mỗi 2,5 giây. Chỗ của mình, của người quen và chỗ đang có người ra / vào (kể cả đang chờ tới lượt
  // đi) luôn được giữ. Đang có nhiều người chờ tới lượt đi thì tạm ngưng (người thật thì không ngưng được, chỉ bản thử).
  useEffect(() => {
    const timer = setInterval(() => {
      if (pendingRef.current.length >= PENDING_MAX) return;
      const prev = sensRef.current;
      const busy = Object.values(transRef.current).filter((t) => t.sen === senRef.current).map((t) => t.idx);
      const next = prev.map((s, i) => {
        const keep: number[] = [];
        if (mySeat && mySeat.sen === i) keep.push(mySeat.idx);
        if (FRIEND.sen === i) keep.push(FRIEND.idx);
        if (i === senRef.current) keep.push(...busy);
        return tick(s, rngRef.current, keep);
      });
      sensRef.current = next;
      setSens(next);
      queueCrowd(prev, next);
    }, 2500);
    return () => clearInterval(timer);
  }, [mySeat]); // eslint-disable-line react-hooks/exhaustive-deps

  // đổi cách xưng hô hoặc tên (ở trang Tôi) thì người đang ngồi ở chỗ của mình cũng đổi theo
  useEffect(() => {
    if (mySeat) setSens((prev) => prev.map((seats, i) => (i === mySeat.sen ? seats.map((x, j) => (j === mySeat.idx ? meOcc : x)) : seats)));
  }, [meOcc]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready || actorOn) return;
    const tm = setTimeout(() => setActorOn(true), 900);
    return () => clearTimeout(tm);
  }, [ready, actorOn]);

  const show = (p: Omit<Play, 'k'>) => setPlay({ ...p, k: ++keyRef.current });
  const playOnce = (p: Omit<Play, 'k'>) =>
    new Promise<void>((res) => {
      doneRef.current = res;
      show(p);
    });
  const move = (pts: Pt[], ms: number) =>
    new Promise<void>((res) => {
      const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
      const tot = lens.reduce((a, b) => a + b, 0);
      if (tot < 0.5) {
        setTimeout(res, ms);
        return;
      }
      Animated.sequence(
        pts.slice(1).map((p, i) => Animated.timing(pos, { toValue: { x: p.x, y: p.y }, duration: Math.max(1, (ms * lens[i]) / tot), easing: Easing.linear, useNativeDriver: true })),
      ).start(() => res());
    });
  const moveProf = (prof: Seg[]) =>
    new Promise<void>((res) => {
      if (!prof.length) {
        res();
        return;
      }
      Animated.sequence(
        prof.map((g) => Animated.timing(pos, { toValue: g.to, duration: Math.max(1, g.ms), easing: Math.abs(g.vs - g.ve) < 1e-3 ? Easing.linear : accel(g.vs, g.ve), useNativeDriver: true })),
      ).start(() => res());
    });

  /** Đi theo đường `pts`. `face`: hướng đang quay mặt lúc bắt đầu; `endFace`: hướng cần quay mặt lúc tới nơi. */
  async function runPath(pts: Pt[], face: Dir | null, endFace: Dir | null = null): Promise<Dir> {
    pos.setValue({ x: pts[0].x, y: pts[0].y });
    meHold.current = pts[0];
    const set = CHARS[meRef.current];
    // hướng quay mặt lúc tới nơi: endFace nếu xoay được (không ngược hẳn hướng đi cuối), không thì hướng đi cuối
    const lastDir = dirOf(pts[pts.length - 2], pts[pts.length - 1]);
    const endDir = endFace && !opposite(endFace, lastDir) ? endFace : lastDir;
    if (!hasTurns(set)) {
      // bộ chưa có đoạn rẽ: đổi hướng bằng hòa mờ, chậm lại ở góc
      for (let i = 1; i < pts.length; i++) {
        if (!alive.current) return endDir;
        const d = dirOf(pts[i - 1], pts[i]);
        const cornerIn = i > 1 && dirOf(pts[i - 2], pts[i - 1]) !== d;
        const cornerOut = i < pts.length - 1 && dirOf(pts[i], pts[i + 1]) !== d;
        const easing = cornerIn && cornerOut ? Easing.inOut(Easing.poly(1.6)) : cornerIn ? Easing.in(Easing.poly(1.6)) : cornerOut ? Easing.out(Easing.poly(1.6)) : Easing.linear;
        const slow = 1 + (cornerIn ? 0.15 : 0) + (cornerOut ? 0.15 : 0);
        show({ name: WALK[d], mode: 'loop' });
        setMeBand(L.zFor(Math.max(pts[i - 1].y, pts[i].y)));
        const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        const ms = Math.max(150, (len / (set.speed * set.scale)) * slow);
        meSeg.current = { t0: Date.now(), tr: track([pts[i - 1], pts[i]]), ms };
        await new Promise<void>((res) => Animated.timing(pos, { toValue: pts[i], duration: ms, easing, useNativeDriver: true }).start(() => res()));
        meSeg.current = null;
        meHold.current = pts[i];
      }
      return endDir;
    }
    for (const leg of planLegs(pts, face, endFace, set)) {
      if (!alive.current) return endDir;
      if (leg.kind === 'walk') show({ name: WALK[leg.dir], mode: 'loop', start: leg.start });
      else {
        const n = (set[leg.name] as Anim).frames.length;
        show({ name: leg.name, mode: leg.rev ? 'rev' : 'once', from: leg.rev ? n - 1 : 0, to: leg.rev ? 0 : n - 1, dur: leg.frameMs });
      }
      setMeAt(leg.pts[0].y);
      const timers = L.zSteps(leg.pts, leg.kind === 'walk' ? profTimeAt(leg.pts[0], leg.prof) : linTimeAt(leg.pts, leg.ms)).map((e) => setTimeout(() => setMeBand(e.z), e.t));
      meSeg.current = { t0: Date.now(), tr: track(leg.pts), ms: leg.ms };
      await (leg.kind === 'walk' ? moveProf(leg.prof) : move(leg.pts, leg.ms));
      meSeg.current = null;
      meHold.current = leg.pts[leg.pts.length - 1];
      timers.forEach(clearTimeout);
    }
    setMeAt(pts[pts.length - 1].y); // tới nơi: đúng lớp của chỗ đứng (đứng trên bồ đoàn thì ở trên bồ đoàn)
    return endDir;
  }
  const sitAnim = () => CHARS[meRef.current].turnSit;
  const bows = () =>
    new Promise<void>((res) => {
      doneRef.current = res;
      show({ name: 'bow', mode: 'loop', reps: BOWS });
    });
  // đứng dậy: người lớn dần lên cỡ đang đi trong lúc đứng
  const standUp = () => {
    const a = sitAnim(), last = a.frames.length - 1;
    return playOnce({ name: 'turnSit', mode: 'rev', from: last, to: a.sitFrom, g0: SEATED_G, g: 1, gMs: (last - a.sitFrom) * a.dur });
  };
  // ngồi xuống: thu dần về cỡ người ngồi để khớp với người xung quanh
  const sitDown = () => {
    const a = sitAnim(), last = a.frames.length - 1;
    return playOnce({ name: 'turnSit', mode: 'once', from: a.sitFrom, to: last, g: SEATED_G, gMs: (last - a.sitFrom) * a.dur });
  };
  /** Tới chỗ mà đang quay mặt ra sau (bước xuống vào chỗ từ lối phía trước): quay lại bàn thờ rồi mới ngồi. */
  const faceAltar = () => {
    const a = sitAnim();
    return playOnce({ name: 'turnSit', mode: 'once', from: a.faceFrom ?? 0, to: a.sitFrom, dur: AROUND_MS });
  };
  const holdSeated = () => {
    const a = sitAnim();
    show({ name: 'turnSit', mode: 'still', from: a.frames.length - 1, g: SEATED_G, gMs: 0 });
  };
  /** Lạy xong (đang quay lưng) thì quay người lại trước khi đi xuống. */
  async function turnAround(): Promise<Dir> {
    const a = sitAnim();
    if (a.faceFrom === undefined) return 'up';
    await playOnce({ name: 'turnSit', mode: 'rev', from: a.sitFrom, to: a.faceFrom, dur: AROUND_MS });
    return 'down';
  }
  /** Đi lên thảm lạy (chỗ giữa, dành cho mình) và lạy. `from` là chỗ đang ngồi (đứng dậy trước) hoặc cửa.
   *  Đang ngồi thì ra làn giữa hai dãy, băng qua làn bên sang làn giữa rồi đi lên. Trả về hướng để đi tiếp. */
  async function toMatAndBow(from: number | 'door', onUp?: () => void): Promise<Dir> {
    if (typeof from === 'number') await standUp();
    onUp?.();
    const pts = from === 'door' ? LN.doorToSpot(0) : [...LN.seatToQueue(from), L.spot(0)];
    const face = typeof from === 'number' && dirOf(pts[0], pts[1]) === 'down' ? await turnAround() : 'up';
    await runPath(pts, face, 'up');
    await bows();
    return turnAround();
  }
  /** Bái 3 bái tại chỗ (clip bái: chắp tay, cúi, buông tay). 2 lần đầu cúi xuống rồi phát ngược lên lại, lần cuối chạy tới hết
   *  clip (đứng lên, buông tay). Chưa có clip bái thì nhún nhẹ bằng đoạn đầu clip lạy như trước. */
  async function standBows() {
    const b = CHARS[meRef.current].bai;
    if (!b) {
      for (let i = 0; i < BOWS; i++) {
        await playOnce({ name: 'bow', mode: 'once', from: 0, to: STAND_BOW_TO, dur: STAND_BOW_MS });
        await playOnce({ name: 'bow', mode: 'rev', from: STAND_BOW_TO, to: 0, dur: STAND_BOW_MS });
      }
      return;
    }
    const bm = baiMs(b);
    await playOnce({ name: 'bai', mode: 'once', from: 0, to: b.bowFrom, dur: bm });
    for (let i = 0; i < BOWS - 1; i++) {
      await playOnce({ name: 'bai', mode: 'once', from: b.bowFrom, to: b.bowPeak, dur: bm });
      await waitMs(bm * 2); // dừng một chút lúc cúi sâu nhất (như người khác)
      await playOnce({ name: 'bai', mode: 'rev', from: b.bowPeak, to: b.bowFrom, dur: bm });
    }
    await playOnce({ name: 'bai', mode: 'once', from: b.bowFrom, to: b.frames.length - 1, dur: bm });
  }

  /** Chạm nệm lạy: đi lên lạy 3 lạy, xong về chỗ cũ (hoặc ra cửa). */
  async function layPhat() {
    if (!ready) return;
    if (walker) {
      showHint(dangDi());
      return;
    }
    setPicked(null);
    const home = mySeat && mySeat.sen === sen ? mySeat.idx : null;
    if (home !== null) setArriving({ sen, idx: home });
    resetShot();
    meSeg.current = null;
    meHold.current = home !== null ? L.seatFoot(home) : null;
    if (home !== null) pos.setValue(L.seatFoot(home));
    setMeAt(home !== null ? L.seatFoot(home).y : L.outside(L.ax).y);
    setActorOn(true);
    walkKind.current = 'lay';
    setWalker({ sen });
    // chỗ của mình vẫn giữ (chỉ ẩn ảnh người ngồi trong lúc đi), để ảnh đã nạp sẵn khi ngồi lại; đứng dậy xong thì để
    // cuốn kinh lại trên nệm cho người khác biết chỗ có người
    const face = await toMatAndBow(home ?? 'door', () => home !== null && setHeld({ sen, idx: home }));
    // lạy xong: xuống làn bên của khối mình về chỗ (chưa có chỗ thì xuống làn bên phải ra cửa); sắp bước lên nệm thì cầm kinh lên
    const stop = home !== null ? pickBookNear(home) : () => {};
    await runPath(home !== null ? LN.spotToSeat(0, home) : LN.spotToDoor(0, 1), face, home !== null ? 'up' : null);
    stop();
    setHeld(null);
    if (home !== null) await sitDown();
    walkKind.current = null;
    setWalker(null);
    setArriving(null);
  }

  /** Chọn chỗ ngồi: vào từ ngoài cửa, lên lạy Phật ở chỗ giữa thảm lạy rồi xuống làn bên vào chỗ.
   *  Không đổi chỗ: đang ngồi (ở Sen này hay Sen khác) thì phải Rời chỗ trước rồi mới chọn chỗ khác. */
  async function sit(s: number, idx: number) {
    if (claimingRef.current) return; // đang chờ máy chủ giữ chỗ (chưa tới nửa giây)
    if (walker) {
      showHint(dangDi());
      return;
    }
    if (mySeat) {
      showHint('Bạn đang ngồi rồi. Muốn đổi chỗ thì bấm "Rời chỗ" trước.');
      return;
    }
    // giữ chỗ trên máy chủ trước, được rồi mới đi. Chọn trùng: ai tới máy chủ trước được, mình báo chọn chỗ khác, avatar chưa đi.
    claimingRef.current = true;
    setClaiming({ sen: s, idx });
    setPicked(null);
    const ok = await claimSeat(s, idx);
    claimingRef.current = false;
    setClaiming(null);
    if (!alive.current) return;
    if (!ok) {
      showHint('Chỗ này vừa có người khác chọn trước. Bạn chọn chỗ khác nhé.', 4000);
      return;
    }
    const animate = s === senRef.current && ready;
    setArriving({ sen: s, idx });
    if (s === senRef.current) dropTrans(idx);
    resetShot();
    meSeg.current = null;
    meHold.current = null;
    if (animate) setMeAt(L.outside(L.ax).y);
    setActorOn(true);
    walkKind.current = 'vao';
    setWalker({ sen: s });
    // máy chủ đã giữ chỗ: chỗ là của mình, cuốn kinh nằm trên nệm tới lúc mình về tới
    const next = sensRef.current.map((seats, i) => (i === s ? seats.map((x, j) => (j === idx ? meOcc : x)) : seats));
    sensRef.current = next;
    setSens(next);
    setMySeat({ sen: s, idx });
    setHeld({ sen: s, idx });
    // điểm danh: ngồi vào chỗ là có mặt, mỗi chùa mỗi ngày một lần
    const date = new Date().toISOString().slice(0, 10);
    if (!state.attendance.some((a) => a.date === date && a.templeId === t.id)) {
      patch({ attendance: [...state.attendance, { date, templeId: t.id }] });
    }
    if (animate) {
      // mới vào: lạy Phật trước rồi mới vào chỗ
      const face = await toMatAndBow('door');
      const stop = pickBookNear(idx);
      const end = await runPath(LN.spotToSeat(0, idx), face, 'up');
      stop();
      setHeld(null); // về tới nệm: cầm cuốn kinh lên (nếu chưa)
      if (end === 'down') await faceAltar();
      await sitDown();
      holdSeated();
    }
    setHeld(null);
    walkKind.current = null;
    setWalker(null);
    setArriving(null);
  }

  /** Gửi "giữ chỗ" lên máy chủ. Được khi lúc máy chủ nhận chỗ vẫn còn trống và chưa ai giữ (ai gửi trước được trước).
   *  Chưa nối máy chủ: giả lập thời gian chờ rồi xét trên máy (người ra vào giả lập có thể vừa giữ chỗ này trước). */
  async function claimSeat(s: number, idx: number): Promise<boolean> {
    await waitMs(CLAIM_MS);
    const busy = Object.values(transRef.current)
      .filter((o) => o.sen === s)
      .map((o) => o.idx);
    return seatFree(sensRef.current[s], idx, busy);
  }
  /** Đang đi về nệm `idx`: sắp bước lên nệm (PICK_DIST) thì cầm cuốn kinh lên. Trả về hàm thôi theo dõi. */
  function pickBookNear(idx: number) {
    const foot = LRef.current.seatFoot(idx);
    const tm = setInterval(() => {
      const p = meNow(Date.now());
      if (p && Math.hypot(p.x - foot.x, p.y - foot.y) < PICK_DIST) {
        clearInterval(tm);
        setHeld(null);
      }
    }, 80);
    return () => clearInterval(tm);
  }
  /** Chỗ chân avatar của mình lúc này theo chặng đang đi (không xét đang ngồi trên nệm hay không). */
  const meNow = (now: number): Pt | null => {
    const m = meSeg.current;
    if (m) return pointAt(m.tr, lengthOf(m.tr) * Math.min(1, Math.max(0, (now - m.t0) / Math.max(1, m.ms))));
    return meHold.current;
  };

  /** Rời chỗ: đứng dậy, bái 3 bái tại chỗ, quay người, xuống làn giữa hai dãy, ra làn bên rồi ra cửa.
   *  Nệm vẫn là của mình tới khi đã bước khỏi nệm vài bước (FREE_DIST), lúc đó mới trống lại cho người khác. */
  async function leaveSeat() {
    if (walker) {
      showHint(walkKind.current === 'ra' ? 'Bạn đang rời chỗ.' : 'Bạn đang lên lạy Phật, về ngồi xong mới rời chỗ được.');
      return;
    }
    if (!mySeat) {
      showHint(claimingRef.current ? 'Đang giữ chỗ cho bạn, chờ chút nhé.' : 'Bạn chưa ngồi chỗ nào.');
      return;
    }
    const from = mySeat.idx, s = mySeat.sen;
    const animate = s === sen && ready;
    setPicked(null);
    setArriving({ sen: s, idx: from });
    resetShot();
    meSeg.current = null;
    meHold.current = animate ? L.seatFoot(from) : null;
    if (animate) {
      pos.setValue(L.seatFoot(from));
      setMeAt(L.seatFoot(from).y);
    }
    setActorOn(true);
    walkKind.current = 'ra';
    setWalker({ sen: s });
    let freed = false;
    const free = () => {
      if (freed) return;
      freed = true;
      const next = sensRef.current.map((seats, i) => (i === s ? seats.map((x, j) => (j === from ? null : x)) : seats));
      sensRef.current = next;
      setSens(next);
      setMySeat(null);
    };
    if (animate) {
      await standUp();
      await standBows();
      // ra cửa: đi quá mép dưới sảnh tới khi khuất hẳn cả đầu (bị che dần như bước ra khỏi cửa); bước khỏi nệm vài bước
      // thì nệm trống lại ngay
      const pts = LN.seatToDoor(from);
      const face = dirOf(pts[0], pts[1]) === 'down' ? await turnAround() : 'up';
      const foot = L.seatFoot(from);
      const watch = setInterval(() => {
        const p = meNow(Date.now());
        if (!alive.current || (p && offSeat(foot, p))) {
          clearInterval(watch);
          free();
        }
      }, 100);
      await runPath(pts, face);
      clearInterval(watch);
    }
    free();
    walkKind.current = null;
    setWalker(null);
    setArriving(null);
  }

  function sitNextToFriend() {
    if (walker && !mySeat) {
      setSheet(false);
      showHint(dangDi());
      return;
    }
    if (mySeat) {
      Alert.alert('Bạn đang ngồi', `Muốn ngồi cạnh ${FRIEND.ten} thì bấm "Rời chỗ" trước rồi chọn lại.`);
      return;
    }
    const busy = Object.values(transRef.current)
      .filter((o) => o.sen === FRIEND.sen)
      .map((o) => o.idx);
    const n = seatNear(sens[FRIEND.sen], FRIEND.idx, busy);
    if (n < 0) {
      Alert.alert('Hết chỗ', `Không còn chỗ trống cạnh ${FRIEND.ten} ở ${SEN_NAMES[FRIEND.sen]}.`);
      return;
    }
    setSen(FRIEND.sen);
    void sit(FRIEND.sen, n);
    setSheet(false);
  }

  async function invite() {
    const path = `phong-tung?id=${t.id}&sen=${sen + 1}`;
    // bản web gửi link của chính trang web đang mở (người nhận bấm là vào thẳng Phật đường); app gửi link mở app
    const link = Platform.OS === 'web' ? `${window.location.origin}/${path}` : `coinguon://${path}`;
    const message = `Cùng tụng kinh tối nay tại ${t.name}, ${t.tungGio}: ${link}`;
    try {
      await Share.share({ message });
    } catch (e) {
      // trình duyệt không có khung chia sẻ (thường là máy tính) thì chép link; bấm Hủy trong khung chia sẻ thì thôi
      if (Platform.OS !== 'web' || (e as { name?: string } | null)?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(message);
        Alert.alert('Đã chép link mời', 'Dán vào tin nhắn để gửi cho người thân hoặc bạn đạo.');
      } catch {
        Alert.alert('Link mời', link);
      }
    }
  }

  const seats = sens[sen];
  const count = (i: number) => sens[i].filter(Boolean).length;
  const total = sens.reduce((a, s) => a + s.filter(Boolean).length, 0);
  const sel = picked && picked.sen === sen ? seats[picked.idx] : null;
  const selMine = !!picked && mySeat?.sen === picked.sen && mySeat.idx === picked.idx;

  /** Khung tên của người đang được chạm: ngay trên đầu (hàng đầu sát mép trên thì hiện dưới bồ đoàn). */
  function nameTag() {
    if (!sel || !picked || !ready) return null;
    const f = L.seatFoot(picked.idx);
    const BW = 190;
    const left = Math.min(Math.max(8, f.x * k - BW / 2), box.w - BW - 8);
    const headY = (f.y - HEAD * CHARS[sel.nv].scale) * k;
    const above = headY > (selMine ? 44 : 72);
    return (
      <View
        style={{
          position: 'absolute',
          left,
          width: BW,
          ...(above ? { bottom: box.h - headY + 4 } : { top: (f.y + 14) * k }),
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: dark.ink,
          alignItems: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: 4,
          zIndex: 50,
        }}
      >
        <Text style={{ color: '#1C1712', fontSize: 14, fontWeight: '600' }} numberOfLines={1}>
          {selMine ? `${sel.ten} (bạn)` : sel.ten}
        </Text>
        {!selMine && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setPicked(null);
              Alert.alert('Báo cáo hoặc chặn', `Gửi báo cáo về "${sel.ten}", hoặc chặn để không thấy người này?`, [
                { text: 'Hủy', style: 'cancel' },
                { text: 'Báo cáo', onPress: () => Alert.alert('Đã gửi báo cáo', 'Cảm ơn bạn. Chúng tôi sẽ xem xét.') },
                { text: 'Chặn', style: 'destructive', onPress: () => Alert.alert('Đã chặn', 'Bản thử: chưa có tác dụng thật.') },
              ]);
            }}
            style={{ minHeight: 32, justifyContent: 'center' }}
          >
            <Text style={{ color: dark.red, fontSize: 12, fontWeight: '600' }}>Báo cáo · Chặn</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark.bg }}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 52 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="back" size={24} color={dark.ink} />
        </Pressable>
        <Text style={{ flex: 1, color: dark.ink, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
          {t.name}
        </Text>
        {t.livestreamUrl && (
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: dark.red }}>
            <Text style={{ color: '#FFF1E8', fontSize: 11, fontWeight: '600', letterSpacing: 0.5 }}>ĐANG PHÁT</Text>
          </View>
        )}
      </View>

      <LivePlayer url={t.livestreamUrl} photo={t.phatDuongPhoto} width={vScale < 1 && box.w > 0 ? (box.w - 32) * vScale : undefined} />
      <View style={{ flexDirection: 'row', marginHorizontal: 16, marginTop: 10, padding: 3, borderRadius: 14, backgroundColor: dark.surface2 }}>
        {([['hall', 'Phật đường'], ['kinh', 'Kinh']] as const).map(([key, label]) => {
          const on = tab === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setTab(key)}
              style={{ flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? dark.accent : 'transparent' }}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: on ? dark.onAccent : dark.ink }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Hai tab dùng chung một chỗ. Tab đang ẩn vẫn giữ nguyên trên màn hình, chỉ trong suốt và không nhận chạm:
          ẩn bằng display: 'none' thì React Native gỡ hẳn cả cây khung, quay lại phải nạp lại mọi ảnh nên hiện chậm. */}
      <View style={{ flex: 1 }}>
        <View
          pointerEvents={tab === 'hall' ? 'auto' : 'none'}
          accessibilityElementsHidden={tab !== 'hall'}
          importantForAccessibility={tab === 'hall' ? 'auto' : 'no-hide-descendants'}
          // tab đang xem nằm trên cùng (zIndex): trên web, chữ trong tab ẩn vẫn nhận chạm dù lớp ngoài pointerEvents none
          // (máy nhỏ: chữ "Trang trước" của tab Kinh nằm đúng chỗ nút chân trang của sảnh)
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: tab === 'hall' ? 1 : 0, zIndex: tab === 'hall' ? 1 : 0 }}
        >
          {/* Sân khấu: nền tối -> sàn gỗ -> ảnh trang trí -> thảm, nệm lạy, người -> hàng nút Sen, khung tên */}
          <View
            style={{ flex: 1, overflow: 'hidden', backgroundColor: dark.bg }}
            onLayout={(e) => {
              const w = Math.floor(e.nativeEvent.layout.width), h = Math.floor(e.nativeEvent.layout.height);
              // phòng khi đo ra 0 (lúc mới mở): giữ số đo cũ
              if (w <= 0 || h <= 0) return;
              setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
              const full = ((w - 32) * 9) / 16; // khung phát đủ cỡ
              // đang thu khung phát thì sân khấu đã cao thêm (1 - vScale) * full: trừ ra để có chiều cao lúc khung phát đủ cỡ
              const s = videoScaleFor(w, h - (1 - vScaleRef.current) * full, full);
              if (Math.abs(s - vScaleRef.current) > 0.005) {
                vScaleRef.current = s;
                setVScale(s);
              }
            }}
          >
            {ready && (
              // cả sảnh vẽ bằng điểm thiết kế rồi phóng theo k; chạm vào chỗ trống thì ẩn khung tên
              <Pressable
                accessible={false}
                onPress={() => setPicked(null)}
                style={{ position: 'absolute', left: 0, top: 0, width: Wd, height: roomH, overflow: 'hidden', transform: [{ scale: k }], transformOrigin: [0, 0, 0] }}
              >
                {/* sàn gỗ + ánh sáng: bắt đầu dưới phần đục của ảnh trang trí */}
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: floorTop / k, width: Wd, height: roomH - floorTop / k, overflow: 'hidden', backgroundColor: FLOOR_BG }}>
                  {Array.from({ length: Math.ceil((roomH - floorTop / k) / FLOOR_H) }, (_, i) => (
                    <Image key={i} source={HALL_IMG.floor} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: (Wd - Math.max(FLOOR_W, Wd)) / 2, top: i * FLOOR_H, width: Math.max(FLOOR_W, Wd), height: FLOOR_H }} />
                  ))}
                  <Image source={HALL_IMG.light} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: L.oy - LIGHT_EXT - floorTop / k, width: Wd, height: LIGHT_H + 2 * LIGHT_EXT }} />
                </View>
                {/* ảnh trang trí: chân bậc thềm ngay trên nệm lạy, mép dưới mờ dần vào sàn gỗ */}
                <Image source={HALL_IMG.decor} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: decor.top / k, width: Wd, height: decor.h / k }} />
                {/* thảm lối giữa: từ dưới nệm lạy tới cửa, rộng dần về phía cửa (chỉ viền vẽ sẵn trong ảnh) */}
                <Image source={HALL_IMG.carpet} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: L.ax - CARPET.w / 2, top: L.oy + CARPET.top, width: CARPET.w, height: roomH - L.oy - CARPET.top }} />
                {/* thảm lạy chữ nhật 5 chỗ: 2 chỗ trái cho khối trái, 2 chỗ phải cho khối phải, chỗ giữa dành cho mình */}
                <Image source={HALL_IMG.mat} fadeDuration={0} style={{ position: 'absolute', left: L.ax - MAT_IMG.w / 2, top: L.oy, width: MAT_IMG.w, height: MAT_IMG.h }} />
                {/* đỉnh hương giữa lối, chân trên nửa trong thảm lạy, che chân bậc thềm; chạm xuyên qua xuống thảm lạy */}
                <View pointerEvents="none" style={{ position: 'absolute', left: L.ax - DINH.ax, top: L.oy + DINH.dy - DINH.footY, width: DINH.w, height: DINH.h }}>
                  <Image source={HALL_IMG.dinh} fadeDuration={0} accessibilityLabel="Đỉnh hương" style={{ width: DINH.w, height: DINH.h }} />
                </View>
                <HuongTrenDinh litAt={huongLuc} cx={L.ax} cy={L.oy + DINH.dy - DINH.footY + DINH.mouthY} live={tab === 'hall'} />
                <Pressable accessibilityRole="button" accessibilityLabel="Thảm lạy Phật" onPress={() => void layPhat()} style={{ position: 'absolute', left: L.ax - MAT_IMG.w / 2 + 12, top: L.oy + 5, width: MAT_IMG.w - 24, height: 50 }} />
                {Array.from({ length: ROWS }, (_, r) =>
                  Array.from({ length: COLS }, (_, c) => {
                    const idx = r * COLS + c;
                    const occ = seats[idx];
                    const mine = mySeat?.sen === sen && mySeat.idx === idx;
                    const isPicked = picked?.sen === sen && picked.idx === idx;
                    const hidden = arriving && arriving.sen === sen && arriving.idx === idx;
                    const f = L.seatFoot(idx);
                    const tr = trans[idx] && trans[idx].sen === sen ? trans[idx] : null;
                    // người đang đứng dậy rời đi: chỗ đã trống nhưng vẫn vẽ người đó tới lúc mờ hẳn
                    const who = occ ?? tr?.occ ?? null;
                    const sc = who ? CHARS[who.nv].scale : 1;
                    // ảnh ngồi ẩn khi: mình đang đi tới / rời chỗ này; người khác đang xoay lưng ngồi xuống (ngồi xong mới hiện);
                    // người khác đã bắt đầu đứng dậy (khung đứng dậy hiện thay, trước đó vẫn giữ ảnh ngồi để không chớp)
                    const still = hidden || (tr && (tr.dir === 'in' || tr.up)) ? 0 : 1;
                    // cuốn kinh: nệm có người giữ mà người đó chưa về tới (mình đang đi lạy; người khác đang vào chỗ)
                    const book = (held && held.sen === sen && held.idx === idx) || (tr && tr.dir === 'in' && !tr.atSeat);
                    const isClaiming = claiming?.sen === sen && claiming.idx === idx;
                    return (
                      <Pressable
                        key={idx}
                        accessibilityRole="button"
                        accessibilityLabel={
                          mine ? 'Chỗ của bạn' : tr ? (tr.dir === 'in' ? `Chỗ có người giữ: ${tr.occ.ten}` : `${tr.occ.ten} đang rời chỗ`) : who ? `Chỗ có người: ${who.ten}` : 'Chỗ trống, chạm để ngồi'
                        }
                        onPress={() => {
                          if (tr && !mine) {
                            // nệm có người giữ (đang vào chỗ, hay vừa bái xong mà chưa bước khỏi nệm): báo cho biết, chưa chọn được
                            showHint(
                              tr.dir === 'in'
                                ? tr.pending
                                  ? 'Chỗ này có người giữ rồi.'
                                  : `Chỗ của ${tr.occ.ten}: đang lên lạy Phật rồi về ngồi.`
                                : `${tr.occ.ten} đang rời chỗ, bước khỏi nệm là chọn được.`,
                            );
                            return;
                          }
                          if (occ) setPicked((p) => (p && p.sen === sen && p.idx === idx ? null : { sen, idx }));
                          else void sit(sen, idx);
                        }}
                        style={{ position: 'absolute', left: L.cellX(idx), top: L.rowY(r), width: L.cellW, height: CELL_H, zIndex: L.seatZ(r) }}
                      >
                        <Image source={HALL_IMG.cushion} fadeDuration={0} style={{ position: 'absolute', left: L.cellW / 2 - CUSH.w / 2, top: f.y - L.rowY(r) - CUSH.dy, width: CUSH.w, height: CUSH.h }} />
                        {(mine || isClaiming || (isPicked && occ)) && (
                          <Image
                            source={HALL_IMG.mine}
                            fadeDuration={0}
                            style={{
                              position: 'absolute',
                              left: L.cellW / 2 - RING.w / 2,
                              top: f.y - L.rowY(r) - RING.dy,
                              width: RING.w,
                              height: RING.h,
                              ...(mine || isClaiming ? null : { tintColor: dark.ink }),
                            }}
                          />
                        )}
                        {book && (
                          <Image
                            source={HALL_IMG.kinh}
                            fadeDuration={0}
                            style={{ position: 'absolute', left: f.x - L.cellX(idx) - KINH.ax, top: f.y - L.rowY(r) - KINH.dy - KINH.ay, width: KINH.w, height: KINH.h }}
                          />
                        )}
                        {who && (
                          // luôn gắn sẵn, chỉ ẩn bằng độ mờ: khi người đi vào ngồi xong, ảnh hiện ngay không phải nạp (hết chớp)
                          <View pointerEvents="none" style={{ position: 'absolute', left: f.x - L.cellX(idx), top: f.y - L.rowY(r), opacity: still }}>
                            <Image source={seatedImg(who.nv, who.look)} fadeDuration={0} style={{ position: 'absolute', left: -AX * S * sc, top: -AY * S * sc, width: CW * S * sc, height: CH * S * sc }} />
                          </View>
                        )}
                      </Pressable>
                    );
                  }),
                )}
                {/* người khác đi trọn đường: tự đặt lớp (zIndex) theo chỗ chân, như avatar của mình */}
                {Object.values(fulls)
                  .filter((tr) => tr.sen === sen)
                  .map((tr) => {
                    const w = walkersRT.current.get(tr.id);
                    if (!w) return null;
                    return (
                      <CrowdWalker
                        key={tr.id}
                        char={tr.occ.nv}
                        look={tr.occ.look}
                        turnFlip={tr.turnFlip}
                        start={w.p}
                        first={{ g: w.g, i: w.i }}
                        grow0={tr.dir === 'in' ? 1 : SEATED_G}
                        op0={1}
                        onApi={w.setApi}
                      />
                    );
                  })}
                <ZBox
                  z0={2 * ROWS * Z_STEP}
                  onSet={(fn) => {
                    meZSet.current = fn;
                    meZNow.current = -1;
                    applyMeZ();
                  }}
                >
                  <Animated.View
                    pointerEvents="none"
                    style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, opacity: walker && walker.sen === sen ? 1 : 0, transform: pos.getTranslateTransform() }}
                  >
                    {actorOn && <Actor key={myChar} char={myChar} play={play} onDone={() => doneRef.current()} />}
                  </Animated.View>
                </ZBox>
              </Pressable>
            )}
            {hint && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 14, alignItems: 'center', zIndex: 60 }}>
                <Text
                  style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(28,23,18,0.88)', color: dark.ink, fontSize: 14, textAlign: 'center' }}
                >
                  {hint}
                </Text>
              </View>
            )}

            {/* hàng nút Sen nằm trên phần tường tối của ảnh trang trí; bên phải 2 dòng, cao bằng nút Sen */}
            <View
              pointerEvents="box-none"
              style={{ position: 'absolute', left: 0, right: 0, top: SEN_ROW.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chọn khu vực ngồi"
                onPress={() => setSheet(true)}
                style={{
                  minHeight: SEN_ROW.h,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: dark.accent,
                  backgroundColor: 'rgba(28,23,18,0.55)',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Text style={{ color: dark.accent, fontSize: 14, fontWeight: '600' }}>{SEN_NAMES[sen]}</Text>
                <Text style={{ color: dark.soft, fontSize: 12 }}>
                  {count(sen)}/{SEATS}
                </Text>
              </Pressable>
              <View pointerEvents="none" style={{ flexShrink: 1, marginLeft: 12, alignItems: 'flex-end', justifyContent: 'center', minHeight: SEN_ROW.h }}>
                <Text style={{ color: dark.soft, fontSize: 12, lineHeight: 18, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 }} numberOfLines={1}>
                  Tối nay: Kinh Phổ Môn
                </Text>
                <Text style={{ color: dark.soft, fontSize: 12, lineHeight: 18, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 }} numberOfLines={1}>
                  {total} người trong phòng
                </Text>
              </View>
            </View>
            {nameTag()}
          </View>

          <View
            style={{
              flexDirection: 'row',
              gap: 8,
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: 8,
              borderTopWidth: 1,
              borderTopColor: '#2F261C',
            }}
          >
            <NutThapHuong
              litAt={huongLuc}
              onThap={thapHuong}
              onDangChay={(con) => showHint(`Hương đang cháy, còn khoảng ${Math.max(1, Math.ceil(con / 60000))} phút. Cháy hết thì thắp lại.`)}
            />
            {[
              { label: 'Mời bạn', icon: 'share' as const, onPress: () => setSheet(true), primary: false },
              { label: 'Rời chỗ', icon: 'user' as const, onPress: () => void leaveSeat(), primary: false },
              { label: 'Ra ngoài', icon: 'back' as const, onPress: () => router.back(), primary: false },
            ].map((b) => (
              <Pressable
                key={b.label}
                accessibilityRole="button"
                onPress={b.onPress}
                style={{
                  flex: 1,
                  minHeight: 56,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  backgroundColor: b.primary ? dark.accent : dark.surface2,
                }}
              >
                <Icon name={b.icon} size={22} color={b.primary ? dark.onAccent : dark.ink} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: b.primary ? dark.onAccent : dark.ink }}>{b.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View
          pointerEvents={tab === 'kinh' ? 'auto' : 'none'}
          accessibilityElementsHidden={tab !== 'kinh'}
          importantForAccessibility={tab === 'kinh' ? 'auto' : 'no-hide-descendants'}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: tab === 'kinh' ? 1 : 0, zIndex: tab === 'kinh' ? 1 : 0 }}
        >
          <KinhView id={t.tungKinh} />
        </View>
      </View>

      <Modal visible={sheet} animationType="slide" transparent onRequestClose={() => setSheet(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor: dark.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, maxHeight: '88%' }}>
            <ScrollView>
              <Text style={{ fontFamily: 'serif', fontSize: 24, fontWeight: '600', color: dark.ink }}>Chọn khu vực</Text>
              <Text style={{ color: dark.soft, fontSize: 14, marginTop: 2 }}>Sen nào cũng cùng nghe và thấy một buổi tụng.</Text>

              <View style={{ marginTop: 12, gap: 8 }}>
                {SEN_NAMES.map((name, i) => {
                  const n = count(i);
                  const full = n >= SEATS;
                  const on = i === sen;
                  return (
                    <Pressable
                      key={name}
                      disabled={full}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on, disabled: full }}
                      onPress={() => {
                        if (walker) {
                          // đang đi giữa chừng thì không đổi Sen (avatar đang đi trong Sen này)
                          setSheet(false);
                          showHint(dangDi());
                          return;
                        }
                        setSen(i);
                        setPicked(null);
                        setSheet(false);
                      }}
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        backgroundColor: dark.surface2,
                        borderWidth: 2,
                        borderColor: on ? dark.accent : 'transparent',
                        opacity: full ? 0.7 : 1,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View>
                          <Text style={{ fontSize: 16, fontWeight: '600', color: dark.ink }}>{name}</Text>
                          <Text style={{ fontSize: 13, color: dark.soft, marginTop: 2 }}>
                            Chỗ {i * SEATS + 1} đến {(i + 1) * SEATS}
                          </Text>
                        </View>
                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: full ? dark.hairline : dark.accent }}>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: full ? dark.soft : dark.onAccent }}>
                            {full ? 'Đầy' : `Còn ${SEATS - n} chỗ`}
                          </Text>
                        </View>
                      </View>
                      <View style={{ marginTop: 10, height: 6, borderRadius: 3, backgroundColor: dark.hairline }}>
                        <View style={{ width: `${(n / SEATS) * 100}%`, height: 6, borderRadius: 3, backgroundColor: full ? dark.cushion : dark.accent }} />
                      </View>
                      <Text style={{ fontSize: 12, color: dark.soft, marginTop: 6 }}>
                        {n} / {SEATS} chỗ
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={{ marginTop: 20, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: dark.soft }}>
                NGỒI CÙNG NGƯỜI QUEN
              </Text>
              <View style={{ marginTop: 8, padding: 14, borderRadius: 16, backgroundColor: dark.surface, borderWidth: 1, borderColor: dark.hairline }}>
                <Text style={{ color: dark.ink, fontSize: 14, lineHeight: 21 }}>
                  Gửi link cho người thân hoặc bạn đạo. Họ vào bằng link thì app xếp hai bạn ngồi cạnh nhau nếu còn chỗ.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={invite}
                  style={{
                    marginTop: 12,
                    minHeight: 48,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: dark.accent,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <Icon name="share" size={20} color={dark.accent} />
                  <Text style={{ color: dark.accent, fontSize: 15, fontWeight: '600' }}>Gửi link mời</Text>
                </Pressable>
                <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: dark.surface2 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: dark.ink, fontSize: 15, fontWeight: '600' }}>{FRIEND.ten}</Text>
                    <Text style={{ color: dark.soft, fontSize: 12, marginTop: 2 }}>Đang ở {SEN_NAMES[FRIEND.sen]}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={sitNextToFriend}
                    style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: dark.accent, justifyContent: 'center' }}
                  >
                    <Text style={{ color: dark.onAccent, fontSize: 14, fontWeight: '600' }}>Ngồi cạnh</Text>
                  </Pressable>
                </View>
              </View>
              <Text style={{ marginTop: 8, fontSize: 12, lineHeight: 18, color: dark.soft }}>
                Chỉ người nhận link của bạn mới thấy bạn đang ngồi ở đâu. Không ai tìm được bạn bằng tên. Người ra vào và
                Minh Tâm là dữ liệu giả lập.
              </Text>
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSheet(false)}
              style={{ marginTop: 10, minHeight: 48, borderRadius: 14, backgroundColor: dark.surface2, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: dark.ink, fontSize: 15, fontWeight: '600' }}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
