/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import Preview from '@/pages/preview';

function createResponse(body: unknown, init?: ResponseInit) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('preview page', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    // React 19 act() warning suppression for jsdom test harness.
    // @ts-expect-error test-only global
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('shows error when preview data is missing', async () => {
    const fetchMock = vi.fn();
    // @ts-expect-error test override
    global.fetch = fetchMock;

    await act(async () => {
      root.render(React.createElement(Preview));
    });
    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.textContent).toContain('No preview data found. Please go back and select content.');
  });

  it('loads preview html and renders iframe', async () => {
    localStorage.setItem(
      'previewData',
      JSON.stringify({ introduction: 'Hi', movies: [{ id: 'm1' }], subject: 'Subject' })
    );
    const fetchMock = vi.fn(async () => createResponse({ html: '<html><body>Rendered</body></html>' }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    await act(async () => {
      root.render(React.createElement(Preview));
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledWith('/api/send-newsletter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Preview-Only': 'true',
      },
      body: JSON.stringify({ introduction: 'Hi', movies: [{ id: 'm1' }], subject: 'Subject' }),
    });
    const iframe = container.querySelector('iframe[title="Newsletter preview"]') as HTMLIFrameElement | null;
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('srcdoc')).toContain('Rendered');
  });

  it('sends newsletter when user clicks send button', async () => {
    localStorage.setItem(
      'previewData',
      JSON.stringify({ introduction: 'Hi', movies: [{ id: 'm1' }], subject: 'Subject' })
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createResponse({ html: '<html><body>Rendered</body></html>' }))
      .mockResolvedValueOnce(createResponse({ campaignId: 'cmp-123' }));
    // @ts-expect-error test override
    global.fetch = fetchMock;

    await act(async () => {
      root.render(React.createElement(Preview));
    });
    await flush();

    const sendButton = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === 'Send Newsletter'
    );
    expect(sendButton).toBeTruthy();

    await act(async () => {
      sendButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/send-newsletter');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(container.textContent).toContain('Newsletter sent successfully! Campaign ID: cmp-123');
  });
});
