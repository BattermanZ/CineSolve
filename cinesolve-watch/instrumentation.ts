export const runtime = 'nodejs';

export async function register() {
  const { bootstrapApiKeyOnStartup } = await import('@/lib/startup-bootstrap');
  await bootstrapApiKeyOnStartup();
}
