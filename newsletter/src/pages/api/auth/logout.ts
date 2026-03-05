import type { NextApiRequest, NextApiResponse } from 'next';
import { clearSessionCookie } from '@/lib/session-auth';
import { isSameOriginRequest } from '@/lib/internal-auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!isSameOriginRequest(req)) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  clearSessionCookie(res);
  res.status(200).json({ success: true });
}

