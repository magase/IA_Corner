import { describe, expect, it } from 'vitest';
import { toParams } from './api.service';

describe('toParams', () => {
  it('skips empty values and joins arrays as CSV', () => {
    const p = toParams({
      q: '',
      page: 2,
      equipment: ['NONE', 'DUMBBELLS'],
      sport: null,
      x: undefined,
      tags: [],
    });
    expect(p.toString()).toBe('page=2&equipment=NONE,DUMBBELLS');
  });
});
