import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/api/api-error';
import { CatalogApi } from '../../core/api/corner-api';
import { WikiListStore } from './wiki-list.store';

describe('WikiListStore', () => {
  let wiki: ReturnType<typeof vi.fn>;
  let store: WikiListStore;

  beforeEach(() => {
    wiki = vi
      .fn()
      .mockResolvedValue([
        { slug: 'creatina', category: 'SUPPLEMENT', title: 'Creatina', summary: '' },
      ]);
    TestBed.configureTestingModule({
      providers: [WikiListStore, { provide: CatalogApi, useValue: { wiki } }],
    });
    store = TestBed.inject(WikiListStore);
  });

  it('queries by category and trimmed search', async () => {
    await store.setCategory('SUPPLEMENT');
    expect(wiki).toHaveBeenLastCalledWith({ category: 'SUPPLEMENT', q: null });
    await store.setQuery('  creatina ');
    expect(wiki).toHaveBeenLastCalledWith({ category: 'SUPPLEMENT', q: 'creatina' });
    expect(store.items()).toHaveLength(1);
  });

  it('does not reload for unchanged values', async () => {
    await store.setCategory(null);
    await store.setQuery('   ');
    expect(wiki).not.toHaveBeenCalled();
  });

  it('exposes errors', async () => {
    wiki.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', null, null, 'x'));
    await store.load();
    expect(store.error()?.code).toBe('NETWORK_ERROR');
    expect(store.items()).toEqual([]);
    expect(store.loading()).toBe(false);
  });
});
