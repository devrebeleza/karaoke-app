import { describe, expect, it } from 'vitest';
import { sortByViews } from './search';

describe('sortByViews', () => {
  it('ordena de mayor a menor sin mutar la entrada', () => {
    const input = [{ id: 'a', views: 10 }, { id: 'b', views: 1000 }, { id: 'c', views: 0 }];
    expect(sortByViews(input).map((x) => x.id)).toEqual(['b', 'a', 'c']);
    expect(input[0].id).toBe('a');
  });
});
