import type { NextApiRequest, NextApiResponse } from 'next';
import { consumeRateLimit } from '@/lib/rate-limit';
import { isBrowserSameOriginRequest } from '@/lib/internal-auth';
import {
  getConfiguredAdminPasswordHash,
  isSessionAuthConfigured,
  isSessionAuthMisconfigured,
  issueSessionCookie,
} from '@/lib/session-auth';
import { verifyPassword } from '@/lib/password-hash';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isBrowserSameOriginRequest(req)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (isSessionAuthMisconfigured()) {
    res.status(503).json({ error: 'Server misconfigured: session auth secret is required' });
    return;
  }

  if (!isSessionAuthConfigured()) {
    res.status(503).json({ error: 'Server misconfigured: admin password hash is required' });
    return;
  }

  if (!consumeRateLimit(req, res, 'api-auth-login', { windowMs: 15 * 60_000, max: 10 })) {
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Password is required' });
    return;
  }

  const encodedHash = getConfiguredAdminPasswordHash();
  if (!encodedHash) {
    res.status(503).json({ error: 'Server misconfigured: admin password hash is required' });
    return;
  }

  const isValid = await verifyPassword(password, encodedHash);
  if (!isValid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  issueSessionCookie(res);
  res.status(200).json({ success: true });
}
