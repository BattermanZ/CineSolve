type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
type AppTag = 'WATCH';

interface LogMessage {
  app: AppTag;
  level: LogLevel;
  message: string;
  timestamp: string;
  requestId?: string;
  data?: unknown;
}

type RequestIdProvider = () => string | undefined;

let requestIdProvider: RequestIdProvider | undefined;

export function setRequestIdProvider(provider: RequestIdProvider) {
  requestIdProvider = provider;
}

function readEnv(key: string): string | undefined {
  try {
    return typeof process !== 'undefined' ? process.env?.[key] : undefined;
  } catch {
    return undefined;
  }
}

function isVerbose(): boolean {
  return readEnv('CINESOLVE_WATCH_LOG_VERBOSE') === '1';
}

function logFormat(): 'human' | 'json' {
  return readEnv('CINESOLVE_WATCH_LOG_FORMAT') === 'json' ? 'json' : 'human';
}

function safeJson(value: unknown): string {
  const seen = new WeakSet<object>();
  try {
    return JSON.stringify(value, (key, rawValue) => {
      if (rawValue instanceof Error) {
        return {
          name: rawValue.name,
          message: rawValue.message,
          stack: rawValue.stack,
          ...(typeof (rawValue as any).cause === 'undefined' ? {} : { cause: (rawValue as any).cause }),
        };
      }

      if (typeof rawValue === 'bigint') {
        return rawValue.toString();
      }

      if (rawValue && typeof rawValue === 'object') {
        if (seen.has(rawValue)) return '[circular]';
        seen.add(rawValue);
      }

      return rawValue;
    });
  } catch {
    return '"[unserializable]"';
  }
}

function formatHuman(message: LogMessage): string {
  const prefix = `[${message.timestamp}] [${message.app}] ${message.level}${message.requestId ? ` requestId=${message.requestId}` : ''}`;
  if (typeof message.data === 'undefined') return `${prefix} ${message.message}`;
  return `${prefix} ${message.message} data=${safeJson(message.data)}`;
}

class Logger {
  private log(level: LogLevel, message: string, data?: unknown) {
    const includeRequestId = isVerbose();
    const requestId = includeRequestId ? requestIdProvider?.() : undefined;
    const logMessage: LogMessage = {
      app: 'WATCH',
      level,
      message,
      timestamp: new Date().toISOString(),
      ...(requestId ? { requestId } : {}),
      ...(typeof data === 'undefined' ? {} : { data }),
    };

    const payload = logFormat() === 'json' ? safeJson(logMessage) : formatHuman(logMessage);

    if (level === 'ERROR') {
      console.error(payload);
    } else {
      console.log(payload);
    }
  }

  debug(message: string, data?: unknown) {
    if (!isVerbose()) return;
    this.log('DEBUG', message, data);
  }

  info(message: string, data?: unknown) {
    this.log('INFO', message, data);
  }

  warn(message: string, data?: unknown) {
    this.log('WARN', message, data);
  }

  error(message: string, data?: unknown) {
    this.log('ERROR', message, data);
  }
}

export const logger = new Logger();

function isEdgeRuntime(): boolean {
  const nextRuntime = readEnv('NEXT_RUNTIME');
  if (nextRuntime === 'edge') return true;
  return typeof (globalThis as any).EdgeRuntime !== 'undefined';
}

function isNextBuild(): boolean {
  return readEnv('NEXT_PHASE') === 'phase-production-build';
}

// Log startup message only in Node.js runtime (avoid duplicate logs from Edge middleware).
if (
  typeof window === 'undefined' &&
  !isEdgeRuntime() &&
  !isNextBuild() &&
  !(globalThis as any).__CINESOLVE_WATCH_STARTUP_LOGGED__
) {
  (globalThis as any).__CINESOLVE_WATCH_STARTUP_LOGGED__ = true;
  logger.info('CineSolve Watch application starting up', {
    nodeEnv: readEnv('NODE_ENV'),
    port: readEnv('PORT') || 2356,
    movieOfNightApiHost: readEnv('MOVIE_OF_NIGHT_API_HOST') ? 'configured' : 'missing',
  });
}
