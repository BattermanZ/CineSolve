const { PrismaClient } = require('@prisma/client');
const { PrismaLibSql } = require('@prisma/adapter-libsql');
const crypto = require('crypto');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

function resolveSqliteDatabaseUrl(rawUrl) {
  if (!rawUrl) return undefined;
  if (!rawUrl.startsWith('file:')) return rawUrl;

  const withoutPrefix = rawUrl.slice('file:'.length);
  const queryIndex = withoutPrefix.indexOf('?');
  const pathPart = queryIndex === -1 ? withoutPrefix : withoutPrefix.slice(0, queryIndex);
  const queryPart = queryIndex === -1 ? '' : withoutPrefix.slice(queryIndex);

  if (!pathPart.startsWith('./') && !pathPart.startsWith('../')) return rawUrl;

  const absoluteDbPath = path.resolve(__dirname, pathPart);
  fs.mkdirSync(path.dirname(absoluteDbPath), { recursive: true });

  return `file:${absoluteDbPath}${queryPart}`;
}

const databaseUrl =
  resolveSqliteDatabaseUrl(process.env.DATABASE_URL) ??
  `file:${path.join(__dirname, 'prisma', 'database', 'dev.db')}`;

if (databaseUrl.startsWith('file:')) {
  fs.mkdirSync(path.dirname(databaseUrl.slice('file:'.length)), { recursive: true });
}

const adapter = new PrismaLibSql({ url: databaseUrl });
const prisma = new PrismaClient({ adapter });

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

function generateKey() {
  const suffix = crypto.randomBytes(16).toString('hex');
  return `cinesolve_newsletter-app_${Date.now()}_${suffix}`;
}

function hashApiKey(apiKey) {
  const pepper = process.env.CINESOLVE_API_KEY_PEPPER;
  if (!pepper) {
    throw new Error('CINESOLVE_API_KEY_PEPPER is not set');
  }
  return crypto.createHmac('sha256', pepper).update(apiKey, 'utf8').digest('hex');
}

async function createApiKey() {
  try {
    const keyFromArg = getArgValue('--key');
    const keyFromEnv = process.env.NEWSLETTER_API_KEY;
    const keyValue = keyFromArg || keyFromEnv || generateKey();
    const nameValue = getArgValue('--name') || 'newsletter-app';

    const key = await prisma.apiKey.create({
      data: {
        key: null,
        keyHash: hashApiKey(keyValue),
        keyPrefix: null,
        name: nameValue,
        isActive: true,
      }
    });
    console.log('API key record created:', { id: key.id, name: key.name, isActive: key.isActive });
    console.log('API key (store this somewhere safe):', keyValue);
  } catch (error) {
    console.error('Error creating API key:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createApiKey();
