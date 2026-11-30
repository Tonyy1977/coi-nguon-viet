import { router } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, Image, Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { LivePlayer } from '@/components/LivePlayer';
import { Pressable } from '@/components/Pressable';
import { StatusBar } from '@/components/StatusBar';
import { Actor, Play, S, SEATED_G, resetShot, scaleOf, seatedImg } from '@/components/thanh-duong/Actor';
import { BENCH, CARPET_IN, CARPET_SH, CARPET_W, CHAMP, FLOOR_BG, FLOOR_H, FLOOR_W, FONT, HAIR, HALL_IMG, LIGHT_EXT, LIGHT_H, PEW, RING } from '@/components/thanh-duong/art';
import { THANH_DUONG_ONLINE } from '@/lib/online';
import { Dir, Pt, Seg, WALK, dirOf, hasTurns, opposite, planLegs } from '@/lib/phat-duong/plan';
import { useStore } from '@/lib/store';
import { AX, AY, Anim, CH, CHARS, CW, CharAnims, CharKey } from '@/lib/thanh-duong/anims';
import { SEN_ROW, accel, linTimeAt, profTimeAt, stageFit, videoScaleFor } from '@/lib/thanh-duong/layout';
import { COLS, KhuSeats, Occupant, ROWS, SEATS, initialKhu, mulberry32, tick } from '@/lib/thanh-duong/presence';
import { dark as C } from '@/lib/theme';

/**
 * Thánh đường online (Khoa chốt 29/11/2026): phòng chung ai cũng vào được, mở từ nút "Đi lễ online" ở trang chủ.
 * Bản đơn giản chuyển từ bản thử Thanhduong3D: khung phát (chưa có buổi lễ trực tiếp thì hiện bàn thờ Chúa), tab Thánh đường /
 * Bài đọc, sảnh 3 Khu x 32 chỗ ghế quỳ, vào từ cửa (chấm nước thánh, cúi mình ở đầu hàng, vào chỗ, quỳ rồi ngồi), nút
 * Đứng / Quỳ / Ngồi trong lúc lễ, Rời chỗ. Nhân vật của mình theo hồ sơ (6 nhân vật); đang chờ clip động tác nhà thờ nên dùng tạm
 * khung Phật đường + hiệu ứng (xem src/lib/thanh-duong/anims.ts). Người ra vào là giả lập như Phật đường.
 */

const KHU = ['Khu 1', 'Khu 2', 'Khu 3'];
const AROUND_MS = 70; // ms mỗi khung khi quay người tại chỗ (quay lên bàn thờ / quay ra cửa)
const PRAY_MS = 1600; // mới vào chỗ: quỳ cầu nguyện một lúc rồi mới ngồi
const LEAVE_PRAY_MS = 900; // trước khi về: quỳ một chút
const HOLY_MS = 1100; // chấm nước thánh (tạm: đứng lại một lúc)
const BOW = { down: 650, hold: 450, up: 650, depth: 0.8 }; // cúi mình (tạm: co dọc quanh chân)
const KNEEL_AT = 0.55; // dáng quỳ tạm: khung giữa lúc đứng và lúc ngồi xong của clip ngồi Phật đường
const HEAD = 50; // đỉnh đầu người ngồi cao hơn chỗ đặt chân chừng này (điểm thiết kế): khung tên hiện ngay trên

type Posture = 'ngoi' | 'quy' | 'dung';
const POSTURES: [Posture, string][] = [
  ['dung', 'Đứng'],
  ['quy', 'Quỳ'],
  ['ngoi', 'Ngồi'],
];
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function ThanhDuong() {
  useKeepAwake();
  // nhân vật của mình theo hồ sơ (đổi ở trang Tôn giáo); mình luôn mặc áo gốc. Tên: như chỗ chung, tên thánh chỉ khi chọn Công giáo
  const { state, displayName } = useStore();
  const me: CharKey = state.profile.xungHo ?? 'anh';
  const meRef = useRef(me);
  meRef.current = me;
  const meOcc: Occupant = useMemo(() => ({ nv: me, look: 0, ten: displayName }), [me, displayName]);

  const rngRef = useRef(mulberry32(20261126));
  const [khus, setKhus] = useState<KhuSeats[]>(() => {
    const rng = rngRef.current;
    return [initialKhu(0, rng), initialKhu(1, rng), initialKhu(2, rng)];
  });
  const [khu, setKhu] = useState(1);
  const [mySeat, setMySeat] = useState<{ khu: number; idx: number } | null>(null);
  const [picked, setPicked] = useState<{ khu: number; idx: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState<'hall' | 'doc'>('hall');
  const [posture, setPosture] = useState<Posture>('ngoi');
  const postureRef = useRef<Posture>('ngoi');

  // ---- Sân khấu: đo vùng dưới hai tab tới thanh nút dưới, co giãn đều cả sảnh (k) cho vừa ----
  const [box, setBox] = useState({ w: 0, h: 0 });
  const ready = box.w > 0 && box.h > 0;
  const { k, L, decor, floorTop } = useMemo(() => stageFit(ready ? box.w : 390, ready ? box.h : 480), [ready, box.w, box.h]);
  const Wd = L.W, roomH = L.roomH;
  const [vScale, setVScale] = useState(1);
  const vScaleRef = useRef(1);

  // ---- Người đi ----
  const [walker, setWalker] = useState<{ khu: number } | null>(null);
  const [arriving, setArriving] = useState<{ khu: number; idx: number } | null>(null);
  const [busy, setBusy] = useState(false); // đang đi, đang đổi dáng: chưa nhận lệnh mới
  const [play, setPlay] = useState<Play>({ name: 'walkDown', mode: 'still', k: 0 });
  const [walkerZ, setWalkerZ] = useState(2 * ROWS);
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const bend = useRef(new Animated.Value(1)).current;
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

  // Giả lập người ra vào mỗi 2,5 giây. Chỗ của mình và chỗ đang đi tới luôn được giữ.
  const keepRef = useRef<{ khu: number; idx: number }[]>([]);
  keepRef.current = [mySeat, arriving].filter(Boolean) as { khu: number; idx: number }[];
  useEffect(() => {
    const timer = setInterval(() => {
      setKhus((prev) => prev.map((s, i) => tick(s, rngRef.current, keepRef.current.filter((x) => x.khu === i).map((x) => x.idx))));
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  // đổi tên / nhân vật (hồ sơ) thì người đang ngồi ở chỗ của mình cũng đổi theo
  useEffect(() => {
    if (mySeat) setKhus((prev) => prev.map((seats, i) => (i === mySeat.khu ? seats.map((x, j) => (j === mySeat.idx ? meOcc : x)) : seats)));
  }, [meOcc]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready || actorOn) return;
    const tm = setTimeout(() => setActorOn(true), 900);
    return () => clearTimeout(tm);
  }, [ready, actorOn]);

  const set = (): CharAnims => CHARS[meRef.current];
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

  /** Đi theo đường `pts`. `face`: hướng đang quay mặt lúc bắt đầu; `endFace`: hướng cần quay mặt lúc tới nơi. Trả về hướng quay mặt lúc tới. */
  async function runPath(pts: Pt[], face: Dir | null, endFace: Dir | null = null): Promise<Dir> {
    pos.setValue({ x: pts[0].x, y: pts[0].y });
    const cs = set();
    const lastDir = dirOf(pts[pts.length - 2], pts[pts.length - 1]);
    const endDir = endFace && !opposite(endFace, lastDir) ? endFace : lastDir;
    if (!hasTurns(cs)) {
      for (let i = 1; i < pts.length; i++) {
        if (!alive.current) return endDir;
        const d = dirOf(pts[i - 1], pts[i]);
        show({ name: WALK[d], mode: 'loop' });
        setWalkerZ(L.zFor(Math.max(pts[i - 1].y, pts[i].y)));
        const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        await new Promise<void>((res) => Animated.timing(pos, { toValue: pts[i], duration: Math.max(150, len / (cs.speed * cs.scale)), easing: Easing.linear, useNativeDriver: true }).start(() => res()));
      }
      return endDir;
    }
    for (const leg of planLegs(pts, face, endFace, cs)) {
      if (!alive.current) return endDir;
      if (leg.kind === 'walk') show({ name: WALK[leg.dir], mode: 'loop', start: leg.start });
      else {
        const n = (cs[leg.name] as Anim).frames.length;
        show({ name: leg.name, mode: leg.rev ? 'rev' : 'once', from: leg.rev ? n - 1 : 0, to: leg.rev ? 0 : n - 1, dur: leg.frameMs });
      }
      setWalkerZ(L.zFor(leg.pts[0].y));
      const timers = L.zSteps(leg.pts, leg.kind === 'walk' ? profTimeAt(leg.pts[0], leg.prof) : linTimeAt(leg.pts, leg.ms)).map((e) => setTimeout(() => setWalkerZ(e.z), e.t));
      await (leg.kind === 'walk' ? moveProf(leg.prof) : move(leg.pts, leg.ms));
      timers.forEach(clearTimeout);
    }
    setWalkerZ(L.zFor(pts[pts.length - 1].y));
    return endDir;
  }

  // ---- Các động tác ở nhà thờ. Có clip nhà thờ (anims.ts) thì dùng clip; chưa có thì dùng tạm khung ngồi của Phật đường. ----
  const sitR = () => {
    const a = set().turnSit, last = a.frames.length - 1;
    return { last, from: a.sitFrom, face: a.faceFrom ?? 0, kneel: Math.round(a.sitFrom + KNEEL_AT * (last - a.sitFrom)) };
  };
  /** Đang quay mặt ra cửa (vừa bước xuống vào chỗ, hoặc đi xuống lối giữa): quay lại bàn thờ. */
  const faceAltar = () => {
    const q = set().quyVao;
    if (q) return playOnce({ name: 'quyVao', mode: 'once', from: q.faceFrom ?? 0, to: q.sitFrom, dur: AROUND_MS });
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'once', from: r.face, to: r.from, dur: AROUND_MS });
  };
  /** Đang quay lưng (vừa cúi mình xong): quay người lại để đi xuống lối giữa. */
  async function turnAround(): Promise<Dir> {
    const q = set().quyVao;
    if (q) await playOnce({ name: 'quyVao', mode: 'rev', from: q.sitFrom, to: q.faceFrom ?? 0, dur: AROUND_MS });
    else {
      const r = sitR();
      await playOnce({ name: 'turnSit', mode: 'rev', from: r.from, to: r.face, dur: AROUND_MS });
    }
    return 'down';
  }
  /** Đứng (quay lưng) mà không làm gì: khung đứng sau lưng. */
  const standStill = () => {
    const q = set().quyVao;
    if (q) show({ name: 'quyVao', mode: 'still', from: q.sitFrom });
    else show({ name: 'turnSit', mode: 'still', from: sitR().from });
  };
  /** Cúi mình chào bàn thờ (theo lệ Việt Nam). Tạm: đứng sau lưng rồi co dọc quanh chân. */
  async function bow() {
    if (set().cui) return playOnce({ name: 'cui', mode: 'once' });
    standStill();
    await new Promise<void>((res) =>
      Animated.sequence([
        Animated.timing(bend, { toValue: BOW.depth, duration: BOW.down, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.delay(BOW.hold),
        Animated.timing(bend, { toValue: 1, duration: BOW.up, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]).start(() => res()),
    );
  }
  /** Chấm nước thánh, làm dấu. Tạm: đứng lại một lúc cạnh bình. */
  async function holyWater() {
    if (set().nuocThanh) return playOnce({ name: 'nuocThanh', mode: 'once' });
    standStill();
    await sleep(HOLY_MS);
  }
  /** Đứng (quay lưng) -> quỳ; nhỏ dần về cỡ người ngồi cho khớp người xung quanh. */
  const standToKneel = () => {
    const q = set().quyVao;
    if (q) {
      const last = q.frames.length - 1;
      return playOnce({ name: 'quyVao', mode: 'once', from: q.sitFrom, to: last, g: SEATED_G, gMs: (last - q.sitFrom) * q.dur });
    }
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'once', from: r.from, to: r.kneel, g: SEATED_G, gMs: (r.kneel - r.from) * set().turnSit.dur });
  };
  /** Quỳ -> đứng (quay lưng); lớn dần lên cỡ người đang đi nếu `grow`. */
  const kneelToStand = (grow: boolean) => {
    const q = set().quyVao;
    const g = grow ? { g0: SEATED_G, g: 1 } : { g: SEATED_G };
    if (q) {
      const last = q.frames.length - 1;
      return playOnce({ name: 'quyVao', mode: 'rev', from: last, to: q.sitFrom, ...g, gMs: (last - q.sitFrom) * q.dur });
    }
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'rev', from: r.kneel, to: r.from, ...g, gMs: (r.kneel - r.from) * set().turnSit.dur });
  };
  const kneelToSit = () => {
    if (set().quyNgoi) return playOnce({ name: 'quyNgoi', mode: 'once', g: SEATED_G });
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'once', from: r.kneel, to: r.last, g: SEATED_G });
  };
  const sitToKneel = () => {
    const a = set().quyNgoi;
    if (a) return playOnce({ name: 'quyNgoi', mode: 'rev', from: a.frames.length - 1, to: 0, g: SEATED_G });
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'rev', from: r.last, to: r.kneel, g: SEATED_G });
  };
  const sitToStand = () => {
    if (set().ngoiDung) return playOnce({ name: 'ngoiDung', mode: 'once', g: SEATED_G });
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'rev', from: r.last, to: r.from, g: SEATED_G });
  };
  const standToSit = () => {
    const a = set().ngoiDung;
    if (a) return playOnce({ name: 'ngoiDung', mode: 'rev', from: a.frames.length - 1, to: 0, g: SEATED_G });
    const r = sitR();
    return playOnce({ name: 'turnSit', mode: 'once', from: r.from, to: r.last, g: SEATED_G });
  };
  /** Giữ dáng hiện tại ở chỗ ngồi (khung đứng yên). */
  const holdPosture = (p: Posture) => {
    const cs = set(), r = sitR();
    if (p === 'quy') {
      if (cs.quyVao) show({ name: 'quyVao', mode: 'still', from: cs.quyVao.frames.length - 1, g: SEATED_G, gMs: 0 });
      else show({ name: 'turnSit', mode: 'still', from: r.kneel, g: SEATED_G, gMs: 0 });
    } else if (p === 'dung') {
      if (cs.ngoiDung) show({ name: 'ngoiDung', mode: 'still', from: cs.ngoiDung.frames.length - 1, g: SEATED_G, gMs: 0 });
      else show({ name: 'turnSit', mode: 'still', from: r.from, g: SEATED_G, gMs: 0 });
    } else show({ name: 'turnSit', mode: 'still', from: r.last, g: SEATED_G, gMs: 0 });
  };
  /** Đổi dáng tại chỗ; ngồi là điểm giữa (đứng sang quỳ thì đi qua ngồi). */
  async function changePosture(from: Posture, to: Posture) {
    if (from === to) return;
    if (from === 'ngoi') await (to === 'quy' ? sitToKneel() : sitToStand());
    else if (from === 'quy') {
      await kneelToSit();
      if (to === 'dung') await sitToStand();
    } else {
      await standToSit();
      if (to === 'quy') await sitToKneel();
    }
  }
  /** Từ dáng đang có ở chỗ ngồi đứng dậy (quay lưng) để đi: ngồi thì quỳ cầu nguyện chút rồi đứng. */
  async function getUp(p: Posture) {
    if (p === 'ngoi') {
      await sitToKneel();
      await sleep(LEAVE_PRAY_MS);
      await kneelToStand(true);
    } else if (p === 'quy') await kneelToStand(true);
    else {
      await standToSit();
      await sitToKneel();
      await kneelToStand(true);
    }
  }
  /** Tới chỗ (đang quay mặt `end`): quay lên bàn thờ, quỳ cầu nguyện một lúc, rồi ngồi. */
  async function settle(end: Dir) {
    if (end === 'down') await faceAltar();
    await standToKneel();
    await sleep(PRAY_MS);
    await kneelToSit();
    holdPosture('ngoi');
  }

  function begin(k0: number, idx: number, from: Pt | null) {
    setArriving({ khu: k0, idx });
    resetShot();
    bend.setValue(1);
    if (from) {
      pos.setValue(from);
      setWalkerZ(L.zFor(from.y));
    }
    setActorOn(true);
    setWalker({ khu: k0 });
    setBusy(true);
  }
  /** Chạm chỗ trống: vào nhà thờ (hoặc đổi chỗ) rồi ngồi. */
  async function sit(k0: number, idx: number) {
    if (busy) return;
    const old = mySeat;
    const animate = k0 === khu && ready;
    const sameKhu = !!old && old.khu === k0;
    begin(k0, idx, animate ? (sameKhu ? L.seatFoot(old!.idx) : L.door) : null);
    setKhus((prev) =>
      prev.map((seats, i) => {
        const next = seats.slice();
        if (old && old.khu === i) next[old.idx] = null;
        if (i === k0) next[idx] = meOcc;
        return next;
      }),
    );
    setMySeat({ khu: k0, idx });
    setPicked(null);
    const p0 = postureRef.current;
    postureRef.current = 'ngoi';
    setPosture('ngoi');
    if (animate) {
      const r = L.rowOf(idx);
      if (sameKhu) {
        await getUp(p0);
        const along = L.alongRow(old!.idx, idx);
        if (along) await settle(await runPath(along, 'up', 'up'));
        else {
          const out = L.outOfSeat(old!.idx);
          const pts = L.rowOf(old!.idx) === r ? out : [...out, L.bowAt(r)];
          const end = await runPath(pts, 'up', 'up');
          if (end === 'down') await faceAltar();
          await bow();
          await settle(await runPath(L.intoSeat(idx), 'up', 'up'));
        }
      } else {
        // mới vào: chấm nước thánh ở cửa, đi lên lối giữa, cúi mình ở đầu hàng, vào chỗ
        await runPath([L.door, L.holy], 'up', 'up');
        await holyWater();
        await runPath([L.holy, L.bowAt(r)], 'up', 'up');
        await bow();
        await settle(await runPath(L.intoSeat(idx), 'up', 'up'));
      }
    }
    setWalker(null);
    setArriving(null);
    setBusy(false);
  }

  /** Rời chỗ: quỳ chút, đứng dậy, ra lối giữa, cúi mình chào bàn thờ, quay người rồi ra cửa. */
  async function leaveSeat() {
    if (!mySeat || busy) return;
    const from = mySeat.idx, k0 = mySeat.khu;
    const animate = k0 === khu && ready;
    begin(k0, from, animate ? L.seatFoot(from) : null);
    setKhus((prev) => prev.map((seats, i) => (i === k0 ? seats.map((x, j) => (j === from ? null : x)) : seats)));
    setMySeat(null);
    setPicked(null);
    const p0 = postureRef.current;
    postureRef.current = 'ngoi';
    setPosture('ngoi');
    if (animate) {
      await getUp(p0);
      await runPath(L.outOfSeat(from), 'up', 'up');
      await bow();
      const face = await turnAround();
      await runPath([L.bowAt(L.rowOf(from)), L.door], face);
    }
    setWalker(null);
    setArriving(null);
    setBusy(false);
  }

  /** Nút Đứng / Quỳ / Ngồi trong lúc lễ. */
  async function pickPosture(p: Posture) {
    if (!mySeat || busy || p === postureRef.current) return;
    if (mySeat.khu !== khu || !ready) {
      postureRef.current = p;
      setPosture(p);
      return;
    }
    const from = postureRef.current;
    postureRef.current = p;
    setPosture(p);
    begin(mySeat.khu, mySeat.idx, L.seatFoot(mySeat.idx));
    holdPosture(from);
    await changePosture(from, p);
    holdPosture(p);
    if (p === 'ngoi') {
      setWalker(null);
      setArriving(null);
    }
    setBusy(false);
  }

  const seats = khus[khu];
  const count = (i: number) => khus[i].filter(Boolean).length;
  const total = khus.reduce((a, s) => a + s.filter(Boolean).length, 0);
  const sel = picked && picked.khu === khu ? seats[picked.idx] : null;
  const selMine = !!picked && mySeat?.khu === picked.khu && mySeat.idx === picked.idx;
  const seatedHere = !!mySeat && mySeat.khu === khu;
  // giữ người của mình hiện ở chỗ khi đang đứng / quỳ (không đi đâu)
  const showWalker = (walker && walker.khu === khu) || (seatedHere && posture !== 'ngoi');

  /** Khung tên của người đang được chạm: ngay trên đầu (hàng đầu sát mép trên thì hiện dưới ghế). */
  function nameTag() {
    if (!sel || !picked || !ready) return null;
    const f = L.seatFoot(picked.idx);
    const BW = 190;
    const left = Math.min(Math.max(8, f.x * k - BW / 2), box.w - BW - 8);
    const headY = (f.y - HEAD * scaleOf(sel.nv)) * k;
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
          backgroundColor: C.ink,
          alignItems: 'center',
          zIndex: 50,
          elevation: 4,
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
            <Text style={{ color: C.red, fontSize: 12, fontWeight: '600' }}>Báo cáo · Chặn</Text>
          </Pressable>
        )}
      </View>
    );
  }

  const half = (r: number, h: 0 | 1) => {
    const first = r * COLS + h * (COLS / 2);
    return { x: L.cellX(first), w: (COLS / 2) * L.cellW, foot: L.seatFoot(first).y };
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, height: 52 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="back" size={24} color={C.ink} />
        </Pressable>
        <Text style={{ flex: 1, color: C.ink, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
          {THANH_DUONG_ONLINE}
        </Text>
      </View>

      {/* Khung phát Thánh lễ: chưa có buổi lễ trực tiếp (nhúng link tính sau) thì hiện bàn thờ Chúa */}
      <LivePlayer url={null} anh={HALL_IMG.thanhLe} nhanAnh="Bàn thờ Chúa" width={vScale < 1 && box.w > 0 ? (box.w - 32) * vScale : undefined} />
      <View style={{ flexDirection: 'row', marginHorizontal: 16, marginTop: 10, padding: 3, borderRadius: 14, backgroundColor: C.surface2 }}>
        {(
          [
            ['hall', 'Thánh đường'],
            ['doc', 'Bài đọc'],
          ] as const
        ).map(([key, label]) => {
          const on = tab === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              aria-selected={on}
              onPress={() => setTab(key)}
              style={{ flex: 1, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.accent : 'transparent' }}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: on ? C.onAccent : C.ink }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }}>
        <View
          pointerEvents={tab === 'hall' ? 'auto' : 'none'}
          // tab đang xem nằm trên cùng: trên web, chữ trong tab ẩn vẫn nhận chạm dù lớp ngoài pointerEvents none
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: tab === 'hall' ? 1 : 0, zIndex: tab === 'hall' ? 1 : 0 }}
        >
          <View
            style={{ flex: 1, overflow: 'hidden', backgroundColor: C.bg }}
            onLayout={(e) => {
              const w = Math.floor(e.nativeEvent.layout.width), h = Math.floor(e.nativeEvent.layout.height);
              if (w <= 0 || h <= 0) return;
              setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
              const full = ((w - 32) * 9) / 16;
              // chiều cao sân khấu nếu khung phát đủ cỡ: khung đang thu nhỏ thì sân khấu đã được thêm phần thu lại
              const s = videoScaleFor(w, h - (1 - vScaleRef.current) * full, full);
              if (Math.abs(s - vScaleRef.current) > 0.005) {
                vScaleRef.current = s;
                setVScale(s);
              }
            }}
          >
            {ready && (
              <Pressable
                accessible={false}
                onPress={() => setPicked(null)}
                style={{ position: 'absolute', left: 0, top: 0, width: Wd, height: roomH, overflow: 'hidden', transform: [{ scale: k }], transformOrigin: [0, 0, 0] }}
              >
                {/* sàn đá + ánh sáng */}
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: floorTop / k, width: Wd, height: roomH - floorTop / k, overflow: 'hidden', backgroundColor: FLOOR_BG }}>
                  {Array.from({ length: Math.ceil((roomH - floorTop / k) / FLOOR_H) }, (_, i) => (
                    <Image key={i} source={HALL_IMG.floor} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: (Wd - Math.max(FLOOR_W, Wd)) / 2, top: i * FLOOR_H, width: Math.max(FLOOR_W, Wd), height: FLOOR_H }} />
                  ))}
                  <Image source={HALL_IMG.light} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: L.oy - LIGHT_EXT - floorTop / k, width: Wd, height: LIGHT_H + 2 * LIGHT_EXT }} />
                </View>
                {/* cung thánh: chân bậc thấp nhất ngay trên hàng ghế đầu, mép dưới mờ vào sàn */}
                <Image source={HALL_IMG.decor} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: decor.top / k, width: Wd, height: decor.h / k }} />
                {/* thảm lối giữa: từ chân bậc tới cửa */}
                <Image source={HALL_IMG.carpet} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: L.ax - CARPET_W / 2 - CARPET_SH, top: L.oy, width: CARPET_W + 2 * CARPET_SH, height: roomH - L.oy }} />
                {[L.ax - CARPET_W / 2 + CARPET_IN, L.ax + CARPET_W / 2 - CARPET_IN - HAIR].map((x) => (
                  <View key={x} style={{ position: 'absolute', left: x, top: L.oy, width: HAIR, height: roomH - L.oy, backgroundColor: CHAMP }} />
                ))}
                {/* mặt ghế (dưới người ngồi) */}
                {Array.from({ length: ROWS }, (_, r) =>
                  ([0, 1] as const).map((h) => {
                    const p = half(r, h);
                    return <Image key={`b${r}${h}`} source={HALL_IMG.bench} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: p.x, top: p.foot - BENCH.dy, width: p.w, height: BENCH.h, zIndex: 2 * r }} />;
                  }),
                )}
                {/* chỗ ngồi: vòng chỗ của mình, người ngồi */}
                {Array.from({ length: ROWS }, (_, r) =>
                  Array.from({ length: COLS }, (_, c) => {
                    const idx = r * COLS + c;
                    const occ = seats[idx];
                    const mine = mySeat?.khu === khu && mySeat.idx === idx;
                    const isPicked = picked?.khu === khu && picked.idx === idx;
                    const hidden = (arriving && arriving.khu === khu && arriving.idx === idx) || (mine && posture !== 'ngoi');
                    const f = L.seatFoot(idx);
                    const sc = occ ? scaleOf(occ.nv) : 1;
                    return (
                      <Pressable
                        key={idx}
                        accessibilityRole="button"
                        accessibilityLabel={mine ? 'Chỗ của bạn' : occ ? `Chỗ có người: ${occ.ten}` : 'Chỗ trống, chạm để ngồi'}
                        onPress={() => {
                          if (occ) setPicked((p) => (p && p.khu === khu && p.idx === idx ? null : { khu, idx }));
                          else void sit(khu, idx);
                        }}
                        style={{ position: 'absolute', left: L.cellX(idx), top: L.rowY(r), width: L.cellW, height: f.y - L.rowY(r) + 8, zIndex: 2 * r + 1 }}
                      >
                        {(mine || (isPicked && occ)) && (
                          <Image
                            source={HALL_IMG.mine}
                            fadeDuration={0}
                            style={{ position: 'absolute', left: L.cellW / 2 - RING.w / 2, top: f.y - L.rowY(r) - RING.dy, width: RING.w, height: RING.h, ...(mine ? null : { tintColor: C.ink }) }}
                          />
                        )}
                        {occ && (
                          <View pointerEvents="none" style={{ position: 'absolute', left: f.x - L.cellX(idx), top: f.y - L.rowY(r), opacity: hidden ? 0 : 1 }}>
                            <Image source={seatedImg(occ.nv, occ.look)} fadeDuration={0} style={{ position: 'absolute', left: -AX * S * sc, top: -AY * S * sc, width: CW * S * sc, height: CH * S * sc }} />
                          </View>
                        )}
                      </Pressable>
                    );
                  }),
                )}
                {/* hai bình nước thánh ở cửa */}
                {L.fonts.map((p, i) => (
                  <Image key={`f${i}`} source={HALL_IMG.font} fadeDuration={0} style={{ position: 'absolute', left: p.x - FONT.w / 2, top: p.y - FONT.h, width: FONT.w, height: FONT.h, zIndex: 2 * ROWS + 1 }} />
                ))}
                <Animated.View
                  pointerEvents="none"
                  style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: walkerZ, opacity: showWalker ? 1 : 0, transform: pos.getTranslateTransform() }}
                >
                  {actorOn && <Actor key={me} char={me} play={play} bend={bend} onDone={() => doneRef.current()} />}
                </Animated.View>
                {/* tựa lưng + bục quỳ: che phần dưới người ngồi hàng đó (và người của mình khi đang ở chỗ) */}
                {Array.from({ length: ROWS }, (_, r) =>
                  ([0, 1] as const).map((h) => {
                    const p = half(r, h);
                    return (
                      <Image
                        key={`p${r}${h}`}
                        pointerEvents="none"
                        source={HALL_IMG.pew}
                        fadeDuration={0}
                        resizeMode="stretch"
                        style={{ position: 'absolute', left: p.x - PEW.end, top: p.foot - PEW.foot, width: p.w + 2 * PEW.end, height: PEW.h, zIndex: 2 * r + 1 }}
                      />
                    );
                  }),
                )}
              </Pressable>
            )}

            {/* hàng nút Khu nằm trên phần tường tối của ảnh cung thánh */}
            <View
              pointerEvents="box-none"
              style={{ position: 'absolute', left: 0, right: 0, top: SEN_ROW.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Chọn khu vực ngồi"
                onPress={() => setSheet(true)}
                style={{ minHeight: SEN_ROW.h, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.accent, backgroundColor: 'rgba(28,23,18,0.55)', flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Text style={{ color: C.accent, fontSize: 14, fontWeight: '600' }}>{KHU[khu]}</Text>
                <Text style={{ color: C.soft, fontSize: 12 }}>
                  {count(khu)}/{SEATS}
                </Text>
              </Pressable>
              <View pointerEvents="none" style={{ flexShrink: 1, marginLeft: 12, alignItems: 'flex-end', justifyContent: 'center', minHeight: SEN_ROW.h }}>
                <Text style={{ color: C.soft, fontSize: 12, lineHeight: 18, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 }} numberOfLines={1}>
                  Thánh lễ Chúa nhật 19:30
                </Text>
                <Text style={{ color: C.soft, fontSize: 12, lineHeight: 18, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 }} numberOfLines={1}>
                  {total} người trong nhà thờ
                </Text>
              </View>
            </View>
            {nameTag()}
          </View>

          {/* Dáng trong lúc lễ: Đứng / Quỳ / Ngồi (chỉ khi đã có chỗ) và Rời chỗ */}
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, borderTopWidth: 1, borderTopColor: '#2F261C' }}>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Dáng trong lúc lễ"
              style={{ flex: 3, flexDirection: 'row', padding: 3, borderRadius: 14, backgroundColor: C.surface2, opacity: mySeat ? 1 : 0.45 }}
            >
              {POSTURES.map(([p, label]) => {
                const on = !!mySeat && posture === p;
                return (
                  <Pressable
                    key={p}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: !mySeat || busy }}
                    aria-checked={on}
                    disabled={!mySeat || busy}
                    onPress={() => void pickPosture(p)}
                    style={{ flex: 1, minHeight: 50, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.accent : 'transparent' }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '600', color: on ? C.onAccent : C.ink }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={!mySeat || busy}
              onPress={() => void leaveSeat()}
              style={{ flex: 1.3, minHeight: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface2, opacity: mySeat ? 1 : 0.45 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink }}>Rời chỗ</Text>
            </Pressable>
          </View>
          {/* dòng nhắc luôn chiếm chỗ (chỉ ẩn chữ) để sân khấu không đổi cỡ giữa chừng */}
          <Text style={{ textAlign: 'center', color: C.soft, fontSize: 12, lineHeight: 16, paddingBottom: 6, opacity: !mySeat && !busy ? 1 : 0 }}>Chạm một chỗ trống để vào nhà thờ</Text>
        </View>

        <View pointerEvents={tab === 'doc' ? 'auto' : 'none'} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: tab === 'doc' ? 1 : 0, zIndex: tab === 'doc' ? 1 : 0 }}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
            {[
              ['Bài đọc 1', 'Nội dung bài đọc trong ngày, lấy theo lịch phụng vụ.'],
              ['Đáp ca', 'Thánh vịnh đáp ca của ngày.'],
              ['Bài đọc 2', 'Chúa nhật và lễ trọng mới có bài đọc 2.'],
              ['Tin Mừng', 'Bài Tin Mừng của Thánh lễ.'],
            ].map(([t, d]) => (
              <View key={t} style={{ padding: 14, borderRadius: 14, backgroundColor: C.surface2 }}>
                <Text style={{ color: C.accent, fontSize: 15, fontWeight: '600' }}>{t}</Text>
                <Text style={{ color: C.ink, fontSize: 15, lineHeight: 22, marginTop: 4 }}>{d}</Text>
              </View>
            ))}
            <Text style={{ color: C.soft, fontSize: 12 }}>Bài đọc theo lịch phụng vụ sẽ có sau.</Text>
          </ScrollView>
        </View>
      </View>

      <Modal visible={sheet} animationType="slide" transparent onRequestClose={() => setSheet(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 }}>
            <Text style={{ fontSize: 22, fontWeight: '600', color: C.ink }}>Chọn khu vực</Text>
            <Text style={{ color: C.soft, fontSize: 14, marginTop: 2 }}>Khu nào cũng cùng dự một Thánh lễ.</Text>
            <View style={{ marginTop: 12, gap: 8 }}>
              {KHU.map((name, i) => {
                const n = count(i);
                const full = n >= SEATS;
                const on = i === khu;
                return (
                  <Pressable
                    key={name}
                    disabled={full || busy}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: full }}
                    onPress={() => {
                      setKhu(i);
                      setPicked(null);
                      setSheet(false);
                    }}
                    style={{ padding: 14, borderRadius: 16, backgroundColor: C.surface2, borderWidth: 2, borderColor: on ? C.accent : 'transparent', opacity: full ? 0.7 : 1 }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: C.ink }}>{name}</Text>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: full ? C.soft : C.accent }}>{full ? 'Đầy' : `Còn ${SEATS - n} chỗ`}</Text>
                    </View>
                    <View style={{ marginTop: 10, height: 6, borderRadius: 3, backgroundColor: C.hairline }}>
                      <View style={{ width: `${(n / SEATS) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.accent }} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSheet(false)}
              style={{ marginTop: 12, minHeight: 48, borderRadius: 14, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: C.ink, fontSize: 15, fontWeight: '600' }}>Đóng</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
