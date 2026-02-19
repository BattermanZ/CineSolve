import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const projectRoot = path.resolve(import.meta.dirname, '..');
dotenv.config({ path: path.resolve(projectRoot, '..', '.env') });

function resolveSqliteUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  if (!rawUrl.startsWith('file:')) return rawUrl;

  const withoutPrefix = rawUrl.slice('file:'.length);
  const queryIndex = withoutPrefix.indexOf('?');
  const pathPart = queryIndex === -1 ? withoutPrefix : withoutPrefix.slice(0, queryIndex);
  const queryPart = queryIndex === -1 ? '' : withoutPrefix.slice(queryIndex);

  if (!pathPart.startsWith('./') && !pathPart.startsWith('../')) return rawUrl;

  const absoluteDbPath = path.resolve(projectRoot, pathPart);
  fs.mkdirSync(path.dirname(absoluteDbPath), { recursive: true });

  return `file:${absoluteDbPath}${queryPart}`;
}

function runPrisma(args) {
  return new Promise((resolve, reject) => {
    const prismaCli = path.join(projectRoot, 'node_modules', 'prisma', 'build', 'index.js');
    const databaseUrl = resolveSqliteUrl(process.env.DATABASE_URL);

    const child = spawn(process.execPath, [prismaCli, ...args], {
      cwd: projectRoot,
      env: {
        ...process.env,
        ...(databaseUrl ? { DATABASE_URL: databaseUrl } : {}),
      },
      stdio: 'inherit',
    });

    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Prisma command failed (exit ${code})`));
    });
  });
}

const args = process.argv.slice(2);
if (args.length === 0) {
  process.stderr.write('Usage: node scripts/prisma-runner.mjs <prisma args...>\n');
  process.exit(2);
}

runPrisma(args).catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});

