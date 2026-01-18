import type { NextApiRequest, NextApiResponse } from 'next';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { setRequestIdProvider } from '@/lib/logger';

type RequestContext = {
  requestId: string;
};

const storage = new AsyncLocalStorage<RequestContext>();

setRequestIdProvider(() => storage.getStore()?.requestId);

function createRequestId(): string {
  // Short, human-friendly request id.
  return randomUUID().replace(/-/g, '').slice(0, 12);
}

function getHeaderValue(req: NextApiRequest, name: string): string | null {
  const headers = req.headers ?? {};
  const value = headers[name.toLowerCase()];
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

export function getRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

export async function withRequestContext<T>(
  req: NextApiRequest,
  res: NextApiResponse,
  fn: () => Promise<T>
): Promise<T> {
  const provided = getHeaderValue(req, 'x-request-id');
  const requestId = provided?.trim() || createRequestId();

  res.setHeader('x-request-id', requestId);

  return storage.run({ requestId }, fn);
}
