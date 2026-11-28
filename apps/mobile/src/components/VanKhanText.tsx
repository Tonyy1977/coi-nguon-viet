import { Text } from 'react-native';
import { BLANK } from '@/lib/vankhan';

/** Tô chỗ còn trống để người dùng thấy chỗ cần điền. */
function withBlanks(text: string, blankColor: string) {
  const parts = text.split(BLANK);
  return parts.flatMap((p, i) => (i === 0 ? [p] : [<Text key={i} style={{ color: blankColor, fontWeight: '700' }}>{BLANK}</Text>, p]));
}

/** Các đoạn văn khấn, chữ serif, chỗ trống được tô sáng. */
export function VanKhanText({ paragraphs, size, color, blank }: { paragraphs: string[]; size: number; color: string; blank: string }) {
  return (
    <>
      {paragraphs.map((p, i) => (
        <Text key={i} style={{ fontFamily: 'serif', fontSize: size, lineHeight: size * 1.65, color, marginBottom: size * 0.8 }}>
          {withBlanks(p, blank)}
        </Text>
      ))}
    </>
  );
}
