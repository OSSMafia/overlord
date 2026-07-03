import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * App-level envelope encryption for secrets stored in Postgres (e.g. the GitHub
 * App private key). AES-256-GCM with a 96-bit IV. The 256-bit master key comes
 * from `OVERLORD_ENCRYPTION_KEY` (Key Vault in prod, env locally).
 *
 * Server-only (uses `node:crypto`) — imported via the `@overlord/core/crypto`
 * subpath so it never bundles into client code.
 *
 * Payload format (versioned, self-describing): `v1.<iv>.<tag>.<ciphertext>`,
 * each segment base64url.
 */

const VERSION = 'v1';
const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;

function b64url(buf: Buffer): string {
  return buf.toString('base64url');
}

/** Load + validate the 32-byte master key from a base64 env value. */
export function getEncryptionKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const raw = env.OVERLORD_ENCRYPTION_KEY;
  if (!raw) throw new Error('OVERLORD_ENCRYPTION_KEY is not set');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error(`OVERLORD_ENCRYPTION_KEY must decode to ${KEY_BYTES} bytes, got ${key.length}`);
  }
  return key;
}

/** Encrypt a UTF-8 plaintext, returning the versioned payload string. */
export function encryptSecret(plaintext: string, key: Buffer): string {
  if (key.length !== KEY_BYTES) throw new Error('Invalid encryption key length');
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, b64url(iv), b64url(tag), b64url(ct)].join('.');
}

/** Decrypt a payload produced by {@link encryptSecret}. Throws on tamper/wrong key. */
export function decryptSecret(payload: string, key: Buffer): string {
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error('Malformed or unsupported ciphertext payload');
  }
  const [, ivB64, tagB64, ctB64] = parts;
  const iv = Buffer.from(ivB64!, 'base64url');
  const tag = Buffer.from(tagB64!, 'base64url');
  const ct = Buffer.from(ctB64!, 'base64url');
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

/** Generate a fresh base64 master key (for `OVERLORD_ENCRYPTION_KEY`). */
export function generateEncryptionKey(): string {
  return randomBytes(KEY_BYTES).toString('base64');
}
