import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('dotenv', () => ({
  default: { config: vi.fn(() => ({})) },
  config: vi.fn(() => ({})),
}));

vi.mock('../cache', () => {
  return {
    getCachedStreamingInfo: vi.fn(async () => null),
    cacheStreamingInfo: vi.fn(async () => undefined),
  };
});

const handleApiErrorMock = vi.hoisted(() => vi.fn((err: any) => {
  throw err;
}));

vi.mock('../rate-limit', () => ({
  checkRateLimit: vi.fn(async () => true),
  handleApiError: (error: unknown) => handleApiErrorMock(error),
}));

import { cacheStreamingInfo, getCachedStreamingInfo } from '../cache';
import { getStreamingInfo, organizeStreamingServices } from '../streaming';

describe('getStreamingInfo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throws for invalid imdb id', async () => {
    await expect(getStreamingInfo('nope')).rejects.toThrow('Invalid IMDB ID format');
  });

  it('returns cached data when available', async () => {
    vi.mocked(getCachedStreamingInfo).mockResolvedValueOnce({
      imdbId: 'tt1234567',
      title: 'Cached',
      year: 2020,
      streamingServices: [],
      fetchedAt: 'now',
    } as any);

    const res = await getStreamingInfo('tt1234567');
    expect(res.title).toBe('Cached');
  });

  it('throws a friendly error on 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 } as any))
    );

    await expect(getStreamingInfo('tt1234567')).rejects.toThrow(
      'Movie not found. Please check the IMDB ID and try again.'
    );
  });

  it('delegates non-404 errors to handleApiError', async () => {
    handleApiErrorMock.mockImplementationOnce(() => {
      throw new Error('wrapped');
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 401 } as any))
    );

    await expect(getStreamingInfo('tt1234567')).rejects.toThrow('wrapped');
    expect(handleApiErrorMock).toHaveBeenCalledTimes(1);
  });

  it('caches transformed response on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          imdbId: 'tt1234567',
          title: 'Title',
          releaseYear: 2021,
          overview: 'Overview',
          imageSet: {
            verticalPoster: { w360: 'poster' },
          },
          streamingOptions: {
            us: {
              netflix: {
                service: {
                  id: 'netflix',
                  name: 'Netflix',
                  homePage: 'https://netflix.com',
                },
                type: 'subscription',
                link: 'https://netflix.com/watch',
              },
            },
          },
        }),
      } as any))
    );

    const res = await getStreamingInfo('tt1234567');
    expect(res.title).toBe('Title');
    expect(res.posterUrl).toBe('poster');
    expect(res.streamingServices.length).toBe(1);
    expect(vi.mocked(cacheStreamingInfo)).toHaveBeenCalledTimes(1);
  });

  it('throws a timeout message on AbortError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      })
    );

    await expect(getStreamingInfo('tt1234567')).rejects.toThrow(
      'Streaming provider request timed out. Please try again.'
    );
  });

  it('falls back to firstAirYear when releaseYear is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          imdbId: 'tt1234567',
          title: 'Series',
          firstAirYear: 1999,
          streamingOptions: {},
        }),
      } as any))
    );

    const res = await getStreamingInfo('tt1234567');
    expect(res.year).toBe(1999);
  });
});

describe('organizeStreamingServices', () => {
  it('groups by country and prioritizes nl, fr, gb first', () => {
    const services = [
      {
        name: 'Netflix',
        streamingType: 'subscription',
        link: 'https://x',
        availableCountries: ['us'],
        serviceId: 'netflix',
        serviceName: 'Netflix',
        serviceHomePage: 'https://netflix.com',
      },
      {
        name: 'Prime',
        streamingType: 'subscription',
        link: 'https://x',
        availableCountries: ['fr'],
        serviceId: 'prime',
        serviceName: 'Prime',
        serviceHomePage: 'https://primevideo.com',
      },
      {
        name: 'BBC',
        streamingType: 'free',
        link: 'https://x',
        availableCountries: ['gb'],
        serviceId: 'bbc',
        serviceName: 'BBC',
        serviceHomePage: 'https://bbc.co.uk',
      },
    ] as any;

    const result = organizeStreamingServices(services);
    expect(result.priorityCountries).toEqual(['nl', 'fr', 'gb']);
    expect(result.allCountries.slice(0, 3)).toEqual(['nl', 'fr', 'gb']);
    expect(result.byCountry.nl).toEqual([]);
    expect(result.byCountry.fr).toHaveLength(1);
    expect(result.byCountry.gb).toHaveLength(1);
    expect(result.byCountry.us).toHaveLength(1);
  });
});
