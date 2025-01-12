const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function createApiKey() {
  try {
    const key = await prisma.apiKey.create({
      data: {
        key: 'cinesolve_newsletter-app_1736600731285_vhslfr9qwbq',
        name: 'newsletter-app',
        isActive: true
      }
    });
    console.log('API key created:', key);
  } catch (error) {
    console.error('Error creating API key:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createApiKey();
