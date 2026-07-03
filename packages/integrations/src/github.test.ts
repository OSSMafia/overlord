import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyWebhookSignature } from './github';

const secret = 'webhook-secret';
const payload = JSON.stringify({ action: 'opened', number: 1 });
const validSig = 'sha256=' + createHmac('sha256', secret).update(payload).digest('hex');

describe('verifyWebhookSignature', () => {
  it('accepts a correct signature', async () => {
    expect(await verifyWebhookSignature(payload, validSig, secret)).toBe(true);
  });

  it('rejects a tampered payload', async () => {
    expect(await verifyWebhookSignature(payload + 'x', validSig, secret)).toBe(false);
  });

  it('rejects a missing or malformed header', async () => {
    expect(await verifyWebhookSignature(payload, null, secret)).toBe(false);
    expect(await verifyWebhookSignature(payload, 'md5=abc', secret)).toBe(false);
  });
});
