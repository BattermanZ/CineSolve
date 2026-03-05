import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import path from 'node:path';

const APP_ROOT = '/app';
const WATCH_DIR = path.join(APP_ROOT, 'cinesolve-watch');
const NEWSLETTER_DIR = path.join(APP_ROOT, 'newsletter');
const WATCH_DB_DIR = path.join(WATCH_DIR, 'prisma', 'database');

function log(message) {
  process.stdout.write(`[entrypoint] ${message}\n`);
}

function normalizeDatabaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  if (!rawUrl.startsWith('file:')) return rawUrl;

  const withoutPrefix = rawUrl.slice('file:'.length);
  const queryIndex = withoutPrefix.indexOf('?');
  const pathPart = queryIndex === -1 ? withoutPrefix : withoutPrefix.slice(0, queryIndex);
  const queryPart = queryIndex === -1 ? '' : withoutPrefix.slice(queryIndex);

  if (!pathPart.startsWith('./') && !pathPart.startsWith('../')) return rawUrl;

  const absoluteDbPath = path.resolve(WATCH_DIR, pathPart);
  fs.mkdirSync(path.dirname(absoluteDbPath), { recursive: true });
  return `file:${absoluteDbPath}${queryPart}`;
}

function loadEnvFile(filePath) {
  return fsp
    .readFile(filePath, 'utf8')
    .then((raw) => {
      for (const line of raw.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;

        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();

        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }

        if (key && typeof process.env[key] === 'undefined') {
          process.env[key] = value;
        }
      }
    })
    .catch(() => undefined);
}

function requireEnv(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`${key} is required`);
  }
  return value;
}

async function ensureDir(dirPath) {
  await fsp.mkdir(dirPath, { recursive: true });
}

function runNodeCli({ cwd, args, env }) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: 'inherit',
    });

    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command failed (exit ${code}): node ${args.join(' ')}`));
    });
  });
}

async function runPrismaMigrations() {
  log('Ensuring SQLite database directory exists...');
  await ensureDir(WATCH_DB_DIR);

  const prismaCli = path.join(WATCH_DIR, 'node_modules', 'prisma', 'build', 'index.js');
  log('Running Prisma migrations (watch app)...');
  await runNodeCli({
    cwd: WATCH_DIR,
    args: [prismaCli, 'migrate', 'deploy'],
  });

  log('Generating Prisma client (watch app)...');
  await runNodeCli({
    cwd: WATCH_DIR,
    args: [prismaCli, 'generate'],
  });
}

function startServer({ name, cwd, port, extraEnv }) {
  const serverPath = path.join(cwd, '.next', 'standalone', 'server.js');
  const env = {
    NODE_ENV: 'production',
    PORT: String(port),
    HOSTNAME: '0.0.0.0',
    ...extraEnv,
  };

  log(`Starting ${name} on port ${port}...`);
  const child = spawn(process.execPath, [serverPath], {
    cwd,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
  return child;
}

async function main() {
  log('Booting CineSolve (distroless, rootless)...');
  await loadEnvFile(path.join(APP_ROOT, '.env'));

  process.env.NODE_ENV = 'production';

  process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL =
    process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL || 'http://localhost:2356';
  process.env.CINESOLVE_WATCH_URL = process.env.CINESOLVE_WATCH_URL || process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;

  const defaultDbUrl = 'file:/app/cinesolve-watch/prisma/database/dev.db';
  process.env.DATABASE_URL = normalizeDatabaseUrl(process.env.DATABASE_URL) || defaultDbUrl;
  log(`Using DATABASE_URL=${process.env.DATABASE_URL}`);

  requireEnv('NOTION_DATABASE_ID');
  requireEnv('NOTION_API_KEY');
  requireEnv('NEWSLETTER_API_KEY');
  requireEnv('NEWSLETTER_ADMIN_PASSWORD_HASH');
  requireEnv('NEWSLETTER_SESSION_SECRET');

  process.env.LISTMONK_API_URL = process.env.LISTMONK_API_URL || 'http://localhost:9100/api';
  requireEnv('LISTMONK_API_USER');
  requireEnv('LISTMONK_API_KEY');
  requireEnv('LISTMONK_LIST_ID');
  requireEnv('LISTMONK_FROM_EMAIL');

  process.env.MOVIE_OF_NIGHT_API_HOST =
    process.env.MOVIE_OF_NIGHT_API_HOST || 'streaming-availability.p.rapidapi.com';
  requireEnv('MOVIE_OF_NIGHT_API_KEY');
  requireEnv('SETUP_TOKEN');

  await runPrismaMigrations();

  const children = [];

  children.push(
    startServer({
      name: 'newsletter',
      cwd: NEWSLETTER_DIR,
      port: 2355,
      extraEnv: {
        NEXT_PUBLIC_CINESOLVE_WATCH_URL: process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL,
        CINESOLVE_WATCH_URL: process.env.CINESOLVE_WATCH_URL,
        NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY,
      },
    })
  );

  children.push(
    startServer({
      name: 'cinesolve-watch',
      cwd: WATCH_DIR,
      port: 2356,
      extraEnv: {
        NEXT_PUBLIC_CINESOLVE_WATCH_URL: process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL,
        NEWSLETTER_API_KEY: process.env.NEWSLETTER_API_KEY,
      },
    })
  );

  const shutdown = (signal) => {
    log(`Received ${signal}, shutting down...`);
    for (const child of children) {
      try {
        child.kill(signal);
      } catch {
        // ignore
      }
    }
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  let exited = false;
  for (const child of children) {
    child.on('exit', (code, signal) => {
      if (exited) return;
      exited = true;
      log(`Process exited (${signal || code}); terminating container...`);
      shutdown('SIGTERM');
      process.exit(typeof code === 'number' ? code : 1);
    });
  }
}

main().catch((error) => {
  log(`Fatal error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
