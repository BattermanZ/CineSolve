type Level = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
type AppTag = 'NEWSLETTER';

const APP_TAG: AppTag = 'NEWSLETTER';

let requestIdProvider: (() => string | undefined) | null = null;

export function setRequestIdProvider(provider: () => string | undefined) {
  requestIdProvider = provider;
}

function isVerbose(): boolean {
  return process.env.NEWSLETTER_LOG_VERBOSE === '1';
}

function getLogFormat(): 'human' | 'json' {
  const format = (process.env.NEWSLETTER_LOG_FORMAT || 'human').toLowerCase();
  return format === 'json' ? 'json' : 'human';
}

function toSingleLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function formatValueHuman(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return toSingleLine(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Error) return toSingleLine(value.message);
  return toSingleLine(JSON.stringify(value));
}

function formatDataHuman(data: unknown): string {
  if (!data) return '';

  if (data instanceof Error) {
    return ` error="${formatValueHuman(data)}"`;
  }

  if (typeof data !== 'object') {
    const v = formatValueHuman(data);
    return v ? ` data="${v}"` : '';
  }

  const parts: string[] = [];
  for (const [key, raw] of Object.entries(data as Record<string, unknown>)) {
    const value = formatValueHuman(raw);
    if (!value) continue;
    parts.push(`${key}=${JSON.stringify(value)}`);
  }
  return parts.length ? ` ${parts.join(' ')}` : '';
}

function writeLine(level: Level, line: string) {
  if (level === 'ERROR') {
    console.error(line);
    return;
  }
  if (level === 'WARN') {
    console.warn(line);
    return;
  }
  console.log(line);
}

function log(level: Level, message: string, data?: unknown) {
  if (level === 'DEBUG' && !isVerbose()) return;

  const timestamp = new Date().toISOString();
  const includeRequestId = isVerbose();
  const requestId = includeRequestId ? requestIdProvider?.() : undefined;

  if (getLogFormat() === 'json') {
    const payload = {
      timestamp,
      app: APP_TAG,
      level,
      ...(requestId ? { requestId } : {}),
      message,
      data: data || undefined,
    };
    writeLine(level, JSON.stringify(payload));
    return;
  }

  const rid = requestId ? ` requestId=${requestId}` : '';
  const line = `[${timestamp}] [${APP_TAG}] ${level}${rid} ${toSingleLine(message)}${formatDataHuman(data)}`;
  writeLine(level, line);
}

export const logger = {
  debug: (message: string, data?: unknown) => log('DEBUG', message, data),
  info: (message: string, data?: unknown) => log('INFO', message, data),
  warn: (message: string, data?: unknown) => log('WARN', message, data),
  error: (message: string, data?: unknown) => log('ERROR', message, data),
};
