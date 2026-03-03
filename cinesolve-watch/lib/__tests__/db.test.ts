import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn(function PrismaClientMock() {
    return {};
  }),
}));

vi.mock('@prisma/adapter-libsql', () => ({
  PrismaLibSql: vi.fn(function PrismaLibSqlMock() {
    return {};
  }),
}));

vi.mock('fs', () => ({
  default: {
    existsSync: vi.fn(() => false),
    mkdirSync: vi.fn(),
  },
}));

import { resolveSqliteDatabaseUrl } from '../db';

describe('resolveSqliteDatabaseUrl', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('returns undefined when DATABASE_URL is missing', () => {
    expect(resolveSqliteDatabaseUrl(undefined)).toBeUndefined();
  });

  it('returns non-file URLs unchanged', () => {
    expect(resolveSqliteDatabaseUrl('postgresql://example')).toBe('postgresql://example');
  });

  it('returns absolute file URLs unchanged', () => {
    expect(resolveSqliteDatabaseUrl('file:/tmp/dev.db')).toBe('file:/tmp/dev.db');
  });

  it('does not rewrite relative file URLs when prisma root cannot be found', () => {
    expect(resolveSqliteDatabaseUrl('file:./prisma/database/dev.db')).toBe('file:./prisma/database/dev.db');
  });

  it('rewrites relative file URL based on app root', async () => {
    const fs = (await import('fs')).default as unknown as {
      existsSync: (p: string) => boolean;
      mkdirSync: (p: string, opts: unknown) => void;
    };

    const cwd = '/repo/cinesolve-watch';
    const schemaPath = path.join(cwd, 'prisma', 'schema.prisma');
    vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    vi.mocked(fs.existsSync).mockImplementation((p) => p === schemaPath);

    const url = resolveSqliteDatabaseUrl('file:./prisma/database/dev.db');
    expect(url).toBe('file:/repo/cinesolve-watch/prisma/database/dev.db');
    expect(fs.mkdirSync).toHaveBeenCalledWith('/repo/cinesolve-watch/prisma/database', { recursive: true });
  });

  it('preserves query string when rewriting', async () => {
    const fs = (await import('fs')).default as unknown as {
      existsSync: (p: string) => boolean;
    };

    const cwd = '/repo/cinesolve-watch';
    const schemaPath = path.join(cwd, 'prisma', 'schema.prisma');
    vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    vi.mocked(fs.existsSync).mockImplementation((p) => p === schemaPath);

    const url = resolveSqliteDatabaseUrl('file:./prisma/database/dev.db?connection_limit=1');
    expect(url).toBe('file:/repo/cinesolve-watch/prisma/database/dev.db?connection_limit=1');
  });

  it('rewrites when starting from repo root containing cinesolve-watch/', async () => {
    const fs = (await import('fs')).default as unknown as {
      existsSync: (p: string) => boolean;
    };

    const repoRoot = '/repo';
    const nestedSchemaPath = path.join(repoRoot, 'cinesolve-watch', 'prisma', 'schema.prisma');
    vi.spyOn(process, 'cwd').mockReturnValue(repoRoot);
    vi.mocked(fs.existsSync).mockImplementation((p) => p === nestedSchemaPath);

    const url = resolveSqliteDatabaseUrl('file:./prisma/database/dev.db');
    expect(url).toBe('file:/repo/cinesolve-watch/prisma/database/dev.db');
  });
});
