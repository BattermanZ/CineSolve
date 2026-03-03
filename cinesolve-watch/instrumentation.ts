export const runtime = 'nodejs';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const { bootstrapApiKeyOnStartup } = await import('@/lib/startup-bootstrap');
  await bootstrapApiKeyOnStartup();
}
