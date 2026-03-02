import { bootstrapApiKeyOnStartup } from '@/lib/startup-bootstrap';

export async function register() {
  await bootstrapApiKeyOnStartup();
}

