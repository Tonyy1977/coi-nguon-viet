import { type ReactNode, memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, View } from 'react-native';
import { AX, AY, CH, CHARS, CW, CharKey } from '@/lib/phat-duong/anims';
import { CROWD } from '@/lib/phat-duong/crowd';
import { SB } from './Actor';
import { HALL_IMG } from './art';

/**
 * Người khác đi trọn đường (từ cửa lên lạy rồi về chỗ, hoặc bái tại chỗ rồi ra cửa). Chỉ vẽ: chỗ đứng, độ mờ, cỡ và
 * khung hình do màn Phật đường điều khiển (phong-tung.tsx: bộ điều phối đi lại). Mọi khung gắn sẵn từ đầu, chỉ đổi độ mờ,
 * nên đổi động tác không phải nạp ảnh. Mỗi nhóm khung lật ngang cố định (đi sang trái = khung đi sang phải lật ngang).
 */
export const G = {
  up: 0,
  down: 1,
  side: 2,
  sideL: 3,
  bow: 4,
  turn: 5,
  seat: 6,
  bai: 7,
} as const;
export type GroupId = (typeof G)[keyof typeof G];
/** Khung đang hiện (nhóm g, khung i) và khung cũ đang mờ dần (gg, gi; gt: bước mờ 0..FADE_STEPS). */
export type WView = {
  g: GroupId;
  i: number;
  gg?: GroupId;
  gi?: number;
  gt?: number;
};
export const FADE_STEPS = 6;
export type WalkerApi = {
  pos: Animated.ValueXY;
  op: Animated.Value;
  grow: Animated.Value;
  shade: Animated.Value;
  show: (v: WView) => void;
  setZ: (z: number) => void;
  /** gắn các nhóm khung sắp dùng, xong khi đã nạp hết (hoặc quá 3 giây) */
  need: (gs: GroupId[]) => Promise<void>;
  /** gỡ các nhóm khung không còn dùng */
  drop: (gs: GroupId[]) => void;
};

/** Bộ khung theo màu áo. `turn`: từ quay mặt ra -> nghiêng -> gần quay lưng (turnSit faceFrom..sitFrom-1);
 *  `seat`: ngồi xuống (sitFrom..cuối; khung cuối là ảnh người ngồi cùng màu áo). `prof`: khung nghiêng trong nhóm turn. */
export function walkerSet(char: CharKey, look: number) {
  const c = CHARS[char];
  const x = CROWD[char];
  const a = c.turnSit;
  const f0 = a.faceFrom ?? 0,
    sf = a.sitFrom;
  const l = look - 1;
  const dyed =
    look > 0 && !!c.looks[look] && !!x.up[l] && !!x.down[l] && !!x.bow[l] && !!x.front[l] && !!x.walk[l] && !!x.sit[l] && (!c.bai || !!x.bai?.[l]);
  return {
    up: dyed ? x.up[l] : c.walkUp.frames,
    down: dyed ? x.down[l] : c.walkDown.frames,
    side: dyed ? x.walk[l] : c.walkRight.frames,
    bow: dyed ? x.bow[l] : c.bow.frames,
    /** bái tại chỗ (người rời chỗ); chưa có clip bái thì rỗng */
    bai: (dyed ? x.bai?.[l] : c.bai?.frames) ?? [],
    turn: dyed ? [...x.front[l], ...x.sit[l].slice(0, sf - x.profile)] : a.frames.slice(f0, sf),
    seat: dyed ? [...x.sit[l].slice(sf - x.profile), c.looks[look]] : a.frames.slice(sf),
    prof: x.profile - f0,
    right: x.right,
  };
}

/**
 * Lớp vẽ (zIndex) đổi riêng: chỉ khung bọc này vẽ lại khi đổi lớp, phần bên trong (người, các lớp hoạt ảnh chạy bằng máy)
 * giữ nguyên, không bị vẽ lại mỗi nhịp. `onSet` nhận hàm đổi lớp (gọi một lần sau khi gắn).
 */
export function ZBox({ z0, onSet, children }: { z0: number; onSet: (set: (z: number) => void) => void; children: ReactNode }) {
  const [z, setZ] = useState(z0);
  useEffect(() => onSet(setZ), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        zIndex: z,
      }}
    >
      {children}
    </View>
  );
}

const Frame = memo(function Frame({ src, op, z, onLoad }: { src: number; op: number; z: number; onLoad: () => void }) {
  return (
    <Image
      source={src}
      fadeDuration={0}
      onLoad={onLoad}
      onError={onLoad}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: CW * SB,
        height: CH * SB,
        opacity: op,
        zIndex: z,
      }}
    />
  );
});

type GroupProps = {
  id: GroupId;
  frames: number[];
  flip: boolean;
  v: WView;
  onLoad: (j: number) => void;
};
/** Nhóm có khung đang hiện hoặc đang mờ dần. */
const inUse = (v: WView, id: GroupId) => v.g === id || v.gg === id;
/** Chỉ vẽ lại nhóm có dính tới khung trước hoặc khung sau (mỗi nhịp chỉ 1-2 nhóm vẽ lại). */
const sameGroup = (a: GroupProps, b: GroupProps) =>
  a.id === b.id && a.frames === b.frames && a.flip === b.flip && a.onLoad === b.onLoad && !inUse(a.v, a.id) && !inUse(b.v, b.id);
const Group = memo(function Group({ id, frames, flip, v, onLoad }: GroupProps) {
  const ghost = v.gg === id && v.gi !== undefined && !(v.g === id && v.gi === v.i) ? v.gi : -1;
  const gOp = ghost >= 0 ? Math.pow(1 - (v.gt ?? 0) / FADE_STEPS, 2) : 0;
  const loads = useMemo(() => frames.map((_, j) => () => onLoad(j)), [frames, onLoad]);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: CW * SB,
        height: CH * SB,
        zIndex: ghost >= 0 ? 2 : v.g === id ? 1 : 0,
        transform: flip ? [{ scaleX: -1 }] : undefined,
      }}
    >
      {frames.map((src, j) => (
        <Frame
          key={j}
          src={src}
          op={v.g === id && v.i === j ? 1 : j === ghost ? gOp : 0}
          z={j === ghost ? 2 : v.g === id && v.i === j ? 1 : 0}
          onLoad={loads[j]}
        />
      ))}
    </View>
  );
}, sameGroup);

/** Mỗi nhóm khung chỉ gắn (nạp ảnh, giữ trong bộ nhớ) khi sắp dùng tới, xong thì gỡ: người đi trọn đường giữ khoảng 60-150 khung
 *  thay vì gần 200. `need` gắn thêm nhóm và chờ nạp xong (tối đa WAIT_MS); `drop` gỡ nhóm (trừ nhóm đang hiện). */
const WAIT_MS = 3000;
type Need = {
  need: (gs: GroupId[]) => Promise<void>;
  drop: (gs: GroupId[]) => void;
};

function Stack({
  set,
  turnFlip,
  first,
  onCtl,
}: {
  set: ReturnType<typeof walkerSet>;
  turnFlip: boolean;
  first: WView;
  onCtl: (show: (v: WView) => void, n: Need) => void;
}) {
  const [v, setV] = useState<WView>(first);
  const [active, setActive] = useState<ReadonlySet<GroupId>>(() => new Set([first.g]));
  const vRef = useRef(v);
  vRef.current = v;
  const groups = useMemo<[GroupId, number[], boolean][]>(
    () => [
      [G.up, set.up, false],
      [G.down, set.down, false],
      [G.side, set.side, false],
      [G.sideL, set.side, true],
      [G.bow, set.bow, false],
      [G.turn, set.turn, turnFlip],
      [G.seat, set.seat, false],
      [G.bai, set.bai, false],
    ],
    [set, turnFlip],
  );
  // khung đã nạp của từng nhóm (gắn lại thì đếm lại từ đầu) và những người đang chờ nhóm đó nạp xong
  const seen = useRef(new Map<GroupId, Set<number>>());
  const waiters = useRef(new Map<GroupId, (() => void)[]>());
  const activeRef = useRef(active);
  activeRef.current = active;
  const isReady = (g: GroupId) => (seen.current.get(g)?.size ?? 0) >= groups[g][1].length;
  const onLoads = useMemo(
    () =>
      groups.map(([g, fr]) => (j: number) => {
        const got = seen.current.get(g) ?? new Set<number>();
        seen.current.set(g, got);
        got.add(j);
        if (got.size >= fr.length) {
          for (const res of waiters.current.get(g) ?? []) res();
          waiters.current.delete(g);
        }
      }),
    [groups],
  );
  useEffect(() => {
    const need = (gs: GroupId[]) => {
      const add = gs.filter((g) => !activeRef.current.has(g));
      if (add.length) {
        for (const g of add) seen.current.delete(g);
        const next = new Set(activeRef.current);
        add.forEach((g) => next.add(g));
        activeRef.current = next;
        setActive(next);
      }
      const wait = gs.filter((g) => !isReady(g));
      if (!wait.length) return Promise.resolve();
      return new Promise<void>((res) => {
        let left = wait.length;
        const one = () => {
          if (--left === 0) res();
        };
        for (const g of wait) waiters.current.set(g, [...(waiters.current.get(g) ?? []), one]);
        setTimeout(res, WAIT_MS);
      });
    };
    const drop = (gs: GroupId[]) => {
      const cur = vRef.current;
      const gone = gs.filter((g) => activeRef.current.has(g) && !inUse(cur, g));
      if (!gone.length) return;
      const next = new Set(activeRef.current);
      gone.forEach((g) => {
        next.delete(g);
        seen.current.delete(g);
      });
      activeRef.current = next;
      setActive(next);
    };
    onCtl(setV, { need, drop });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -AX * SB,
        top: -AY * SB,
        width: CW * SB,
        height: CH * SB,
      }}
    >
      {groups.map(([id, fr, flip]) => (active.has(id) || inUse(v, id) ? <Group key={id} id={id} frames={fr} flip={flip} v={v} onLoad={onLoads[id]} /> : null))}
    </View>
  );
}

/** Gốc toạ độ (0, 0) là góc sảnh; `start`: chỗ chân lúc đầu. `onApi` nhận bộ điều khiển (gọi một lần, khi đã sẵn sàng). */
function CrowdWalkerImpl({
  char,
  look,
  turnFlip,
  start,
  first,
  grow0,
  op0,
  onApi,
}: {
  char: CharKey;
  look: number;
  turnFlip: boolean;
  start: { x: number; y: number };
  first: WView;
  grow0: number;
  op0: number;
  onApi: (api: WalkerApi) => void;
}) {
  const c = CHARS[char];
  const set = useMemo(() => walkerSet(char, look), [char, look]);
  const pos = useRef(new Animated.ValueXY(start)).current;
  const op = useRef(new Animated.Value(op0)).current;
  const grow = useRef(new Animated.Value(grow0)).current;
  const shade = useRef(new Animated.Value(grow0 >= 1 ? 1 : 0)).current;
  // đổi lớp (zIndex) chỉ vẽ lại khung bọc ZBox; còn chờ ZBox gắn xong thì nhớ lớp mới nhất
  const zNow = useRef(0);
  const zSet = useRef<((z: number) => void) | null>(null);
  const setZ = (z: number) => {
    zNow.current = z;
    zSet.current?.(z);
  };
  const onCtl = (show: (v: WView) => void, n: Need) => onApi({ pos, op, grow, shade, show, setZ, need: n.need, drop: n.drop });
  // phần bên trong tạo một lần, không bao giờ vẽ lại theo cha
  const inner = useMemo(
    () => (
      // dời chỗ (JS đặt từng nhịp) / mờ dần / cỡ nhân vật / to nhỏ: mỗi thứ một lớp, không lớp nào vẽ lại khi đổi khung
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 0,
          height: 0,
          transform: pos.getTranslateTransform(),
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 0,
            height: 0,
            opacity: op,
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: 0,
              height: 0,
              transform: [{ scale: c.scale }],
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 0,
                height: 0,
                transform: [{ scale: grow }],
              }}
            >
              <Animated.Image
                source={HALL_IMG.shadow}
                fadeDuration={0}
                style={{
                  position: 'absolute',
                  left: -17,
                  top: -9,
                  width: 34,
                  height: 18,
                  opacity: shade,
                }}
              />
              <Stack set={set} turnFlip={turnFlip} first={first} onCtl={onCtl} />
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    ),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <ZBox
      z0={0}
      onSet={(fn) => {
        zSet.current = fn;
        fn(zNow.current);
      }}
    >
      {inner}
    </ZBox>
  );
}

/** Không vẽ lại khi màn cha vẽ lại: mọi thay đổi đi qua bộ điều khiển. */
export const CrowdWalker = memo(CrowdWalkerImpl, (a, b) => a.char === b.char && a.look === b.look && a.turnFlip === b.turnFlip);
