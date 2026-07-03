import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, generateEncryptionKey, getEncryptionKey } from './crypto';

const key = randomBytes(32);

describe('encryptSecret / decryptSecret', () => {
  it('round-trips a secret', () => {
    const secret = '-----BEGIN PRIVATE KEY-----\nabc123\n-----END PRIVATE KEY-----';
    const payload = encryptSecret(secret, key);
    expect(payload.startsWith('v1.')).toBe(true);
    expect(payload).not.toContain(secret);
    expect(decryptSecret(payload, key)).toBe(secret);
  });

  it('produces a fresh IV each call (distinct ciphertexts)', () => {
    expect(encryptSecret('same', key)).not.toBe(encryptSecret('same', key));
  });

  it('fails to decrypt under the wrong key', () => {
    const payload = encryptSecret('top-secret', key);
    expect(() => decryptSecret(payload, randomBytes(32))).toThrow();
  });

  it('detects tampering (auth tag mismatch)', () => {
    const payload = encryptSecret('top-secret', key);
    const parts = payload.split('.');
    const tampered = [parts[0], parts[1], parts[2], Buffer.from('evil').toString('base64url')].join(
      '.',
    );
    expect(() => decryptSecret(tampered, key)).toThrow();
  });

  it('rejects malformed payloads', () => {
    expect(() => decryptSecret('not-a-payload', key)).toThrow();
    expect(() => decryptSecret('v2.a.b.c', key)).toThrow();
  });
});

describe('getEncryptionKey', () => {
  it('reads and validates a base64 32-byte key', () => {
    const k = generateEncryptionKey();
    expect(getEncryptionKey({ OVERLORD_ENCRYPTION_KEY: k } as NodeJS.ProcessEnv).length).toBe(32);
  });

  it('throws when unset', () => {
    expect(() => getEncryptionKey({} as NodeJS.ProcessEnv)).toThrow();
  });

  it('throws on a wrong-length key', () => {
    const short = Buffer.from('too-short').toString('base64');
    expect(() =>
      getEncryptionKey({ OVERLORD_ENCRYPTION_KEY: short } as NodeJS.ProcessEnv),
    ).toThrow();
  });
});
