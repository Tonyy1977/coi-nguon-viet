import { describe, expect, it } from 'vitest';
import { TEMPLES } from '../src/lib/mock';
import { bo_dau, searchTemples } from '../src/lib/search';

const names = (q: string) => searchTemples(TEMPLES, q).map((t) => t.id);

describe('tìm chùa', () => {
  it('bỏ dấu tiếng Việt, kể cả đ', () => {
    expect(bo_dau('Chùa Đại Từ Bi')).toBe('chua dai tu bi');
  });
  it('gõ không dấu vẫn ra chùa có dấu', () => {
    expect(names('an lac')).toEqual(['an-lac']);
    expect(names('Giác Ngộ')).toEqual(['giac-ngo']);
  });
  it('tìm theo thành phố', () => {
    expect(names('garden grove')).toEqual(['tu-bi']);
    expect(names('santa ana')).toEqual(['giac-ngo']);
  });
  it('không cần đúng thứ tự từ', () => {
    expect(names('lac an')).toEqual(['an-lac']);
  });
  it('từ khóa trống thì trả hết, không khớp thì trả rỗng', () => {
    expect(names('   ')).toHaveLength(TEMPLES.length);
    expect(names('xyz')).toEqual([]);
  });
});
