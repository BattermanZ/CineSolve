import crypto from 'crypto';

export function hashApiKey(apiKey: string): string {
  const pepper = process.env.CINESOLVE_API_KEY_PEPPER;
  if (!pepper) {
    throw new Error('CINESOLVE_API_KEY_PEPPER is not set');
  }
  return crypto.createHmac('sha256', pepper).update(apiKey, 'utf8').digest('hex');
}
