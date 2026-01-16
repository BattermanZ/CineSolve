const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const prisma = new PrismaClient();

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

function generateKey() {
  const suffix = crypto.randomBytes(16).toString('hex');
  return `cinesolve_newsletter-app_${Date.now()}_${suffix}`;
}

async function createApiKey() {
  try {
    const keyFromArg = getArgValue('--key');
    const keyFromEnv = process.env.NEWSLETTER_API_KEY;
    const keyValue = keyFromArg || keyFromEnv || generateKey();
    const nameValue = getArgValue('--name') || 'newsletter-app';

    const key = await prisma.apiKey.create({
      data: {
        key: keyValue,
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
