import { logger } from './logger';
import { ensureApiKey } from './startup';

let bootPromise: Promise<void> | null = null;

export async function bootstrapApiKeyOnStartup(): Promise<void> {
  const runtime = process.env.NEXT_RUNTIME;
  if (runtime && runtime !== 'nodejs') {
    return;
  }

  if (!bootPromise) {
    bootPromise = ensureApiKey()
      .then(() => {
        logger.info('Startup API key bootstrap complete');
      })
      .catch((error) => {
        logger.error('Startup API key bootstrap failed', { error });
      });
  }

  await bootPromise;
}

