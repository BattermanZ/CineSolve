#!/usr/bin/env node

import crypto from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

function usage() {
  process.stderr.write('Usage: node scripts/hash-password.mjs "<password>"\n');
}

function scryptAsync(password, salt, keyLength, options) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

async function main() {
  const password = process.argv[2];
  if (!password) {
    usage();
    process.exit(1);
  }

  const normalized = password.normalize('NFKC');
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(normalized, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });

  const encoded = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
  process.stdout.write(`${encoded}\n`);
}

main().catch((error) => {
  process.stderr.write(`Failed to hash password: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});

