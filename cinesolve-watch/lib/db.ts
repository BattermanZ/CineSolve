import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

declare global {
  var prisma: PrismaClient | undefined;
}

const findCinesolveWatchRoot = (startDir: string) => {
  const direct = path.join(startDir, 'prisma', 'schema.prisma');
  if (fs.existsSync(direct)) return startDir;

  const nested = path.join(startDir, 'cinesolve-watch', 'prisma', 'schema.prisma');
  if (fs.existsSync(nested)) return path.join(startDir, 'cinesolve-watch');

  let current = startDir;
  for (let i = 0; i < 8; i += 1) {
    const candidate = path.join(current, 'prisma', 'schema.prisma');
    if (fs.existsSync(candidate)) return current;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }

  return null;
};

export const resolveSqliteDatabaseUrl = (rawUrl: string | undefined) => {
  if (!rawUrl) return undefined;
  if (!rawUrl.startsWith('file:')) return rawUrl;

  const withoutPrefix = rawUrl.slice('file:'.length);
  const queryIndex = withoutPrefix.indexOf('?');
  const pathPart = queryIndex === -1 ? withoutPrefix : withoutPrefix.slice(0, queryIndex);
  const queryPart = queryIndex === -1 ? '' : withoutPrefix.slice(queryIndex);

  if (!pathPart.startsWith('./') && !pathPart.startsWith('../')) return rawUrl;

  const appRoot = findCinesolveWatchRoot(process.cwd());
  if (!appRoot) return rawUrl;

  const absoluteDbPath = path.resolve(appRoot, pathPart);
  fs.mkdirSync(path.dirname(absoluteDbPath), { recursive: true });

  return `file:${absoluteDbPath}${queryPart}`;
};

const prismaClientSingleton = () => {
  const databaseUrl = resolveSqliteDatabaseUrl(process.env.DATABASE_URL);
  return new PrismaClient({
    log: ['error', 'warn'],
    ...(databaseUrl
      ? {
          datasources: {
            db: {
              url: databaseUrl,
            },
          },
        }
      : {}),
  });
};

export const prisma = globalThis.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prisma = prisma;
}

export default prisma; 
