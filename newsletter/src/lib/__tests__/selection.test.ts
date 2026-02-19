import { describe, expect, it } from 'vitest';

import type { NotionMovie } from '@/types/notion';
import { getSelectedMovies, mergeAutoSelection, pruneSelection, setMany, toggleSelection } from '@/lib/selection';

function movie(id: string): NotionMovie {
  return {
    id,
    url: null,
    title: id,
    director: null,
    engName: null,
    synopsis: null,
    cast: null,
    aurelReview: null,
    nadineInsight: null,
    imdbId: null,
    trailer: null,
    imageUrl: null,
    type: null,
    year: null,
    createdTime: '',
    lastEdited: '',
    watchDate: null,
    watchedInCinema: false,
    nadineRating: null,
    aurelRating: null,
    top: null,
    hiddenGem: null,
    genre: [],
    season: null,
  };
}

describe('selection', () => {
  it('mergeAutoSelection defaults unseen IDs to selected', () => {
    const prev = { a: false };
    const next = mergeAutoSelection(prev, [movie('a'), movie('b')]);
    expect(next).toEqual({ a: false, b: true });
  });

  it('toggleSelection flips a single ID', () => {
    expect(toggleSelection({ a: true }, 'a')).toEqual({ a: false });
    expect(toggleSelection({ a: false }, 'a')).toEqual({ a: true });
  });

  it('setMany sets multiple IDs', () => {
    const next = setMany({ a: true, b: false }, ['a', 'b', 'c'], false);
    expect(next).toEqual({ a: false, b: false, c: false });
  });

  it('getSelectedMovies returns movies where selection is not false', () => {
    const list = [movie('a'), movie('b'), movie('c')];
    const selected = getSelectedMovies(list, { a: true, b: false });
    expect(selected.map((m) => m.id)).toEqual(['a', 'c']);
  });

  it('pruneSelection drops IDs not seen recently', () => {
    const { selection, seen } = pruneSelection({ a: true, b: false }, { a: 10, b: 1 }, 12, 5);
    expect(selection).toEqual({ a: true });
    expect(seen).toEqual({ a: 10 });
  });
});
