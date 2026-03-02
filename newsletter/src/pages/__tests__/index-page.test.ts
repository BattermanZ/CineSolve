/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import Home from '@/pages/index';

vi.mock('next/head', () => ({
  default: ({ children }: any) => React.createElement(React.Fragment, null, children),
}));

vi.mock('next/link', () => ({
  default: ({ children }: any) => React.createElement(React.Fragment, null, children),
}));

vi.mock('@/components/RichTextEditor', () => ({
  default: ({ value, onChange }: any) =>
    React.createElement('textarea', {
      value,
      onChange: (e: any) => onChange(e.target.value),
    }),
}));

vi.mock('@/components/MovieSelector', () => ({
  default: () => React.createElement('div', null, 'Movie selector'),
}));

vi.mock('@/components/SelectableMovieList', () => ({
  default: ({ title, movies }: any) =>
    React.createElement('div', { 'data-testid': 'selectable-list' }, `${title} (${movies.length})`),
}));

function createJsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('index page', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    // React 19 act() warning suppression for jsdom test harness.
    // @ts-expect-error test-only global
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders builder structure and mode controls', async () => {
    const fetchMock = vi.fn(async () => createJsonResponse({}, 404));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    await act(async () => {
      root.render(React.createElement(Home, { movies: [] }));
    });
    await flush();

    expect(container.textContent).toContain("Build tonight's newsletter");
    expect(container.textContent).toContain('Selection mode');
    expect(container.textContent).toContain('Date based');
    expect(container.textContent).toContain('Manual');
  });

  it('requests draft status on mount and shows saved state when draft exists', async () => {
    const fetchMock = vi.fn(async () =>
      createJsonResponse({ id: 'd1', subject: 'Subject', introduction: '', movies: [], updatedAt: '2026-02-01T10:00:00Z' })
    );
    // @ts-expect-error test override
    global.fetch = fetchMock;

    await act(async () => {
      root.render(React.createElement(Home, { movies: [] }));
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledWith('/api/draft', { method: 'GET' });
    expect(container.textContent).toContain('Draft: saved');
  });
});
