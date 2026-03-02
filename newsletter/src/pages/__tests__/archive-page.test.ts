import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getServerSideProps } from '@/pages/archive';

const fetchNewslettersMock = vi.fn();

vi.mock('@/lib/archive', () => ({
  fetchNewsletters: (...args: unknown[]) => fetchNewslettersMock(...args),
}));

describe('archive page getServerSideProps', () => {
  beforeEach(() => {
    fetchNewslettersMock.mockReset();
  });

  it('returns newsletters from upstream for requested page', async () => {
    fetchNewslettersMock.mockResolvedValueOnce({
      newsletters: [{ id: 'n1', title: 'T', html: '', sentAt: '', createdAt: '' }],
      pagination: { total: 1, pages: 1, current: 2, limit: 10 },
    });

    const result = await getServerSideProps({ query: { page: '2' } } as any);

    expect(fetchNewslettersMock).toHaveBeenCalledWith(2);
    expect(result).toEqual({
      props: {
        newsletters: [{ id: 'n1', title: 'T', html: '', sentAt: '', createdAt: '' }],
        pagination: { total: 1, pages: 1, current: 2, limit: 10 },
      },
    });
  });

  it('returns fallback props when fetching fails', async () => {
    fetchNewslettersMock.mockRejectedValueOnce(new Error('watch unavailable'));

    const result = await getServerSideProps({ query: {} } as any);

    expect(result).toEqual({
      props: {
        newsletters: [],
        pagination: { total: 0, pages: 1, current: 1, limit: 10 },
        error: 'watch unavailable',
      },
    });
  });
});
