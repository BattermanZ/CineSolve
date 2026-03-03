import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();
const retrieveDatabaseMock = vi.fn();

vi.mock('@/config/constants', () => ({
  CONFIG: {
    NOTION: {
      DATABASE_ID: 'db_1',
      API_KEY: 'notion_key',
    },
  },
}));

vi.mock('@notionhq/client', () => {
  class Client {
    databases = {
      retrieve: (...args: unknown[]) => retrieveDatabaseMock(...args),
    };
    dataSources = {
      query: (...args: unknown[]) => queryMock(...args),
    };
  }

  return {
    Client,
    isFullPage: (page: any) => Boolean(page?.id && page?.properties),
  };
});

function richText(value: string) {
  return { type: 'rich_text', rich_text: [{ plain_text: value }] };
}

function title(value: string) {
  return { type: 'title', title: [{ plain_text: value }] };
}

function select(value: string | null) {
  return { type: 'select', select: value ? { name: value } : null };
}

function multiSelect(values: string[]) {
  return { type: 'multi_select', multi_select: values.map((name) => ({ id: name, name, color: 'default' })) };
}

function url(value: string | null) {
  return { type: 'url', url: value };
}

function files(value: string | null) {
  return value
    ? { type: 'files', files: [{ name: 'img', type: 'external', external: { url: value } }] }
    : { type: 'files', files: [] };
}

function checkbox(value: boolean) {
  return { type: 'checkbox', checkbox: value };
}

function date(start: string | null) {
  return { type: 'date', date: start ? { start } : null };
}

function notionPage(input: {
  id: string;
  title: string;
  type: 'Movie' | 'TV Series';
  watchedInCinema: boolean;
  watchDate: string;
  nadineRating?: string | null;
  aurelRating?: string | null;
  imdbUrl?: string | null;
}) {
  return {
    id: input.id,
    created_time: '2026-01-01T00:00:00.000Z',
    last_edited_time: '2026-01-01T00:00:00.000Z',
    properties: {
      Name: title(input.title),
      Director: richText('Director X'),
      'Eng Name': richText('English Name'),
      Synopsis: richText('Synopsis'),
      Cast: richText('Cast'),
      "Aurel's review": richText('Review'),
      "Nadine's insight": richText('Insight'),
      'IMDb Page': url(input.imdbUrl ?? null),
      'IMDb ID': richText('tt0000001'),
      Trailer: url('https://trailer.example'),
      IMG: files('https://img.example/1.jpg'),
      Type: select(input.type),
      Year: richText('2025'),
      'Watch date': date(input.watchDate),
      'Watched in the cinema': checkbox(input.watchedInCinema),
      "Nadine's rating": select(input.nadineRating ?? null),
      "Aurel's rating": select(input.aurelRating ?? null),
      Top: select(null),
      'Hidden Gem': select(null),
      Genre: multiSelect(['Drama', 'Sci-Fi']),
      Season: select(null),
    },
  };
}

describe('notion lib', () => {
  beforeEach(() => {
    queryMock.mockReset();
    retrieveDatabaseMock.mockReset();
    vi.resetModules();
    delete process.env.NOTION_DATA_SOURCE_ID;
  });

  it('queries in pages and maps/sorts/categories results', async () => {
    retrieveDatabaseMock.mockResolvedValueOnce({
      object: 'database',
      id: 'db_1',
      data_sources: [{ id: 'ds_1', name: 'Main' }],
    });
    queryMock
      .mockResolvedValueOnce({
        results: [
          notionPage({
            id: 'cinema-1',
            title: 'Cinema Movie',
            type: 'Movie',
            watchedInCinema: true,
            watchDate: '2026-01-10',
            aurelRating: '5',
            imdbUrl: 'https://www.imdb.com/title/tt1234567/',
          }),
          notionPage({
            id: 'tv-1',
            title: 'TV Show',
            type: 'TV Series',
            watchedInCinema: false,
            watchDate: '2026-01-08',
            nadineRating: '4',
          }),
        ],
        has_more: true,
        next_cursor: 'cursor_2',
      })
      .mockResolvedValueOnce({
        results: [
          notionPage({
            id: 'movie-1',
            title: 'Home Movie',
            type: 'Movie',
            watchedInCinema: false,
            watchDate: '2026-01-05',
            nadineRating: '3',
          }),
          notionPage({
            id: 'unrated-1',
            title: 'Unrated',
            type: 'Movie',
            watchedInCinema: false,
            watchDate: '2026-01-04',
          }),
        ],
        has_more: false,
        next_cursor: null,
      });

    const { getDatabaseProperties } = await import('@/lib/notion');
    const result = await getDatabaseProperties('2026-01-01', '2026-01-31');

    expect(queryMock).toHaveBeenCalledTimes(2);
    expect(retrieveDatabaseMock).toHaveBeenCalledWith({ database_id: 'db_1' });
    const firstArgs = queryMock.mock.calls[0][0];
    expect(firstArgs.data_source_id).toBe('ds_1');
    expect(firstArgs.filter.and).toEqual([
      { property: 'Watch date', date: { is_not_empty: true } },
      { property: 'Watch date', date: { on_or_after: '2026-01-01' } },
      { property: 'Watch date', date: { on_or_before: '2026-01-31' } },
    ]);
    expect(queryMock.mock.calls[1][0].start_cursor).toBe('cursor_2');

    expect(result.categories.cinema.map((m) => m.id)).toEqual(['cinema-1']);
    expect(result.categories.movies.map((m) => m.id)).toEqual(['movie-1']);
    expect(result.categories.tvShows.map((m) => m.id)).toEqual(['tv-1']);
    expect(result.movies.map((m) => m.id)).toEqual(['cinema-1', 'movie-1', 'tv-1']);
    expect(result.movies[0].imdbId).toBe('tt1234567');
  });

  it('generateNewsletterData returns movies from database properties', async () => {
    retrieveDatabaseMock.mockResolvedValueOnce({
      object: 'database',
      id: 'db_1',
      data_sources: [{ id: 'ds_1', name: 'Main' }],
    });
    queryMock.mockResolvedValueOnce({
      results: [
        notionPage({
          id: 'movie-1',
          title: 'Movie',
          type: 'Movie',
          watchedInCinema: false,
          watchDate: '2026-01-05',
          nadineRating: '3',
        }),
      ],
      has_more: false,
      next_cursor: null,
    });

    const { generateNewsletterData } = await import('@/lib/notion');
    const result = await generateNewsletterData();

    expect(result.movies).toHaveLength(1);
    expect(result.movies[0].id).toBe('movie-1');
  });

  it('propagates query errors', async () => {
    retrieveDatabaseMock.mockResolvedValueOnce({
      object: 'database',
      id: 'db_1',
      data_sources: [{ id: 'ds_1', name: 'Main' }],
    });
    queryMock.mockRejectedValueOnce(new Error('notion unavailable'));
    const { getDatabaseProperties } = await import('@/lib/notion');

    await expect(getDatabaseProperties()).rejects.toThrow('notion unavailable');
  });

  it('uses NOTION_DATA_SOURCE_ID directly when configured', async () => {
    process.env.NOTION_DATA_SOURCE_ID = 'ds_explicit';
    queryMock.mockResolvedValueOnce({
      results: [],
      has_more: false,
      next_cursor: null,
    });

    const { getDatabaseProperties } = await import('@/lib/notion');
    await getDatabaseProperties();

    expect(retrieveDatabaseMock).not.toHaveBeenCalled();
    expect(queryMock.mock.calls[0][0].data_source_id).toBe('ds_explicit');
  });
});
