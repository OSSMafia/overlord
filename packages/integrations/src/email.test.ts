import { describe, expect, it, vi } from 'vitest';
import { consoleEmailClient, createGraphEmailClient, getEmailClient } from './email';

describe('email client', () => {
  it('falls back to console when sender/tenant are unset', () => {
    expect(getEmailClient(undefined, {} as NodeJS.ProcessEnv)).toBe(consoleEmailClient);
    expect(getEmailClient('a@b.com', {} as NodeJS.ProcessEnv)).toBe(consoleEmailClient);
  });

  it('builds a correct Graph sendMail request', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit = {};
    const fetchImpl = (async (url: string, init: RequestInit) => {
      capturedUrl = url;
      capturedInit = init;
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;

    vi.doMock('@azure/identity', () => ({
      DefaultAzureCredential: class {
        async getToken() {
          return { token: 'tok', expiresOnTimestamp: Date.now() + 60_000 };
        }
      },
    }));

    const client = createGraphEmailClient(
      { senderAddress: 'alerts@corp.com', tenantId: 't' },
      fetchImpl,
    );
    await client.send({ to: ['a@b.com', 'c@d.com'], subject: 'Hi', html: '<p>x</p>' });

    expect(capturedUrl).toContain('/users/alerts%40corp.com/sendMail');
    const body = JSON.parse(capturedInit.body as string);
    expect(body.message.subject).toBe('Hi');
    expect(body.message.body.contentType).toBe('HTML');
    expect(body.message.toRecipients).toEqual([
      { emailAddress: { address: 'a@b.com' } },
      { emailAddress: { address: 'c@d.com' } },
    ]);
    expect(capturedInit.headers).toMatchObject({ authorization: 'Bearer tok' });
  });
});
