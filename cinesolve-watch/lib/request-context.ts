import 'server-only';

import { AsyncLocalStorage } from 'node:async_hooks';
import { setRequestIdProvider } from './logger';

type RequestStore = {
  requestId: string;
};

const storage = new AsyncLocalStorage<RequestStore>();

setRequestIdProvider(() => storage.getStore()?.requestId);

export function getOrCreateRequestId(request: Request): string {
  const existing = request.headers.get('x-request-id');
  if (existing) return existing;

  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

export function withRequestContext<T>(requestId: string, fn: () => Promise<T>): Promise<T> {
  return storage.run({ requestId }, fn);
}

