import { NotionMovie } from '@/types/notion';

export type SelectionById = Record<string, boolean>;
export type SeenById = Record<string, number>;

export function mergeAutoSelection(prev: SelectionById, items: NotionMovie[]): SelectionById {
  const next: SelectionById = { ...prev };
  for (const item of items) {
    if (!item.id) continue;
    if (!(item.id in next)) {
      next[item.id] = true;
    }
  }
  return next;
}

export function markSeen(prev: SeenById, fetchSeq: number, items: NotionMovie[]): SeenById {
  const next: SeenById = { ...prev };
  for (const item of items) {
    if (!item.id) continue;
    next[item.id] = fetchSeq;
  }
  return next;
}

export function pruneSelection(
  selection: SelectionById,
  seen: SeenById,
  fetchSeq: number,
  maxAgeFetches: number
): { selection: SelectionById; seen: SeenById } {
  const nextSelection: SelectionById = {};
  const nextSeen: SeenById = {};

  for (const [id, selected] of Object.entries(selection)) {
    const lastSeen = seen[id];
    if (typeof lastSeen !== 'number') continue;
    if (fetchSeq - lastSeen > maxAgeFetches) continue;
    nextSelection[id] = selected;
    nextSeen[id] = lastSeen;
  }

  return { selection: nextSelection, seen: nextSeen };
}

export function toggleSelection(prev: SelectionById, id: string): SelectionById {
  return {
    ...prev,
    [id]: !prev[id],
  };
}

export function setMany(prev: SelectionById, ids: string[], value: boolean): SelectionById {
  const next: SelectionById = { ...prev };
  for (const id of ids) {
    next[id] = value;
  }
  return next;
}

export function getSelectedMovies(movies: NotionMovie[], selection: SelectionById): NotionMovie[] {
  return movies.filter((m) => Boolean(m.id) && selection[m.id] !== false);
}
