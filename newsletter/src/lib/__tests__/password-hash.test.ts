import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/password-hash';

describe('password-hash', () => {
  it('hashes and verifies a password', async () => {
    const encoded = await hashPassword('Correct Horse Battery Staple');
    expect(encoded.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('Correct Horse Battery Staple', encoded)).resolves.toBe(true);
  });

  it('rejects invalid password for existing hash', async () => {
    const encoded = await hashPassword('correct-password');
    await expect(verifyPassword('wrong-password', encoded)).resolves.toBe(false);
  });

  it('rejects malformed hashes', async () => {
    await expect(verifyPassword('password', 'not-a-hash')).resolves.toBe(false);
  });
});

