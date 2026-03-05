#!/usr/bin/env node

import crypto from 'node:crypto';
import readline from 'node:readline';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

function usage() {
  process.stderr.write('Usage: npm run hash-password\n');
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
  if (process.argv.length > 2) {
    process.stderr.write('Error: passphrase arguments are disabled to avoid shell history/process-list leaks.\n');
    usage();
    process.exit(2);
  }

  const password = await readPassword();
  if (!password.trim()) {
    process.stderr.write('Error: password cannot be empty.\n');
    process.exit(1);
  }

  const confirmation = await readPassword('Confirm password: ');
  if (password !== confirmation) {
    process.stderr.write('Error: password confirmation does not match.\n');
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

function readPassword(prompt = 'Password: ') {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    return readPasswordFromStdin();
  }

  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    rl.question(prompt, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });

    rl._writeToOutput = function writeToOutput() {
      rl.output.write('*');
    };
  });
}

async function readPasswordFromStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8').trimEnd();
}

main().catch((error) => {
  process.stderr.write(`Failed to hash password: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
