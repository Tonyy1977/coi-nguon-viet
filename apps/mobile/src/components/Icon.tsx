import { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'home-fill'
  | 'temple'
  | 'church'
  | 'calendar'
  | 'calendar-dots'
  | 'user'
  | 'plus'
  | 'back'
  | 'chevron'
  | 'edit'
  | 'share'
  | 'bell'
  | 'bell-off'
  | 'book'
  | 'book-open'
  | 'altar'
  | 'incense'
  | 'gear'
  | 'megaphone'
  | 'people'
  | 'house-heart'
  | 'clock'
  | 'sun';

/** Bánh răng 8 răng, có lỗ ở giữa (tô kín). */
const GEAR = (() => {
  const n = 8;
  const pts: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const half = Math.PI / n;
    const p = (r: number, t: number) => `${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`;
    pts.push(p(7.4, a - half * 0.72), p(10.4, a - half * 0.42), p(10.4, a + half * 0.42), p(7.4, a + half * 0.72));
  }
  return `M${pts.join('L')}Z M12 8.6a3.4 3.4 0 100 6.8 3.4 3.4 0 100-6.8z`;
})();

export function Icon({ name, size = 22, color = '#000' }: { name: IconName; size?: number; color?: ColorValue }) {
  const common = {
    fill: 'none' as const,
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const solid = { fill: color, stroke: 'none' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'home' && <Path d="M4 11l8-7 8 7v9H4z" {...common} />}
      {name === 'home-fill' && (
        <Path d="M12 2.8l9.6 8.6h-2.7V20a1 1 0 01-1 1h-3.6v-5.6H9.7V21H6.1a1 1 0 01-1-1v-8.6H2.4z" {...solid} />
      )}
      {name === 'temple' && <Path d="M3 10l9-6 9 6M5 10v9h14v-9M9 19v-5h6v5" {...common} />}
      {name === 'church' && <Path d="M12 2.5v4.2M10.2 4.3h3.6M6.5 21v-9.2L12 7.6l5.5 4.2V21M3.5 21h17M10 21v-3.6a2 2 0 014 0V21" {...common} strokeWidth={1.8} />}
      {name === 'clock' && (
        <>
          <Circle cx={12} cy={12} r={8.5} {...common} strokeWidth={1.8} />
          <Path d="M12 7.5V12l3 2" {...common} strokeWidth={1.8} />
        </>
      )}
      {name === 'sun' && (
        <>
          <Circle cx={12} cy={12} r={3.6} {...common} strokeWidth={1.8} />
          <Path
            d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"
            {...common}
            strokeWidth={1.8}
          />
        </>
      )}
      {name === 'calendar' && (
        <>
          <Rect x={4} y={5} width={16} height={15} rx={2} {...common} />
          <Path d="M4 10h16M9 3v4M15 3v4" {...common} />
        </>
      )}
      {name === 'calendar-dots' && (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={2.6} {...common} strokeWidth={1.8} />
          <Path d="M3.5 9.6h17M8 3v4M16 3v4" {...common} strokeWidth={1.8} />
          <Circle cx={8.6} cy={14.8} r={1.15} {...solid} />
          <Circle cx={12} cy={14.8} r={1.15} {...solid} />
          <Circle cx={15.4} cy={14.8} r={1.15} {...solid} />
        </>
      )}
      {name === 'user' && (
        <>
          <Circle cx={12} cy={8} r={4} {...common} />
          <Path d="M4 21c0-4 4-6 8-6s8 2 8 6" {...common} />
        </>
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...common} strokeWidth={2.4} />}
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...common} />}
      {name === 'chevron' && <Path d="M9 5l7 7-7 7" {...common} strokeWidth={2.2} />}
      {name === 'edit' && <Path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" {...common} />}
      {name === 'share' && <Path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" {...common} />}
      {name === 'bell' && <Path d="M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21a2 2 0 004 0" {...common} />}
      {name === 'bell-off' && <Path d="M6 17V11a6 6 0 019-5M18 11v6l2 2H4M10 21a2 2 0 004 0M3 3l18 18" {...common} />}
      {name === 'altar' && <Path d="M4 12h16l-1.6 6.4a2 2 0 01-1.9 1.6h-9a2 2 0 01-1.9-1.6zM9 12V8M12 12V4M15 12V8" {...common} />}
      {name === 'incense' && (
        <Path
          d="M2.8 12.2h18.4M4.4 12.2c.5 4.2 3.6 6.6 7.6 6.6s7.1-2.4 7.6-6.6M9.4 18.4l-.6 2.3h6.4l-.6-2.3M9 12.2V6.6M12 12.2V3.8M15 12.2V6.6"
          {...common}
          strokeWidth={1.8}
        />
      )}
      {name === 'book' && <Path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5M9 7h6" {...common} />}
      {name === 'book-open' && (
        <Path
          d="M12 6.6C10.2 5.1 7.7 4.6 2.8 4.6v14.2c4.9 0 7.4.5 9.2 2 1.8-1.5 4.3-2 9.2-2V4.6c-4.9 0-7.4.5-9.2 2zM12 6.6v14.2"
          {...common}
          strokeWidth={1.8}
        />
      )}
      {name === 'gear' && <Path d={GEAR} fill={color} fillRule="evenodd" stroke={color} strokeWidth={1.2} strokeLinejoin="round" />}
      {name === 'megaphone' && (
        <>
          <Path d="M3 9.8v4.4a1 1 0 001 1h2.1l1.7 4.6a1 1 0 00.95.66h.9a.9.9 0 00.85-1.2L9.3 15.2h.6l7.6 4.1V4.7L9.9 8.8H4a1 1 0 00-1 1z" {...solid} />
          <Path d="M19.8 9.2a4 4 0 010 5.6" {...common} strokeWidth={1.9} />
        </>
      )}
      {name === 'people' && (
        <>
          <Circle cx={12} cy={6.4} r={3.3} {...solid} />
          <Path d="M6.6 21v-3.4a5.4 5.4 0 0110.8 0V21z" {...solid} />
          <Circle cx={4.7} cy={9.4} r={2.4} {...solid} />
          <Path d="M.6 21v-2.5a3.3 3.3 0 013.3-3.3h1.5c.4 0 .8.06 1.1.18a6.9 6.9 0 00-1.1 3.75V21z" {...solid} />
          <Circle cx={19.3} cy={9.4} r={2.4} {...solid} />
          <Path d="M23.4 21v-2.5a3.3 3.3 0 00-3.3-3.3h-1.5c-.4 0-.8.06-1.1.18a6.9 6.9 0 011.1 3.75V21z" {...solid} />
        </>
      )}
      {name === 'house-heart' && (
        <>
          <Path d="M2.6 11.6L12 3.4l9.4 8.2M5.2 9.5v11.2h13.6V9.5" {...common} strokeWidth={1.8} />
          <Path d="M12 17.8l-3-2.9a2 2 0 012.8-2.85l.2.2.2-.2a2 2 0 012.8 2.85z" {...solid} />
        </>
      )}
    </Svg>
  );
}
