import { settings } from '@overlord/db';
import { verifyWebhookSignature } from '@overlord/integrations/github';
import { NextResponse } from 'next/server';
import { getTemporal } from '@/lib/temporal';

const TRIGGER_EVENTS = new Set([
  'push',
  'repository',
  'dependabot_alert',
  'installation_repositories',
]);

/** GitHub App webhook: verify signature, then kick a security sync on repo changes. */
export async function POST(req: Request) {
  const secret = await settings.getGithubWebhookSecret();
  if (!secret) return new NextResponse('GitHub not configured', { status: 503 });

  const payload = await req.text();
  const signature = req.headers.get('x-hub-signature-256');
  if (!(await verifyWebhookSignature(payload, signature, secret))) {
    return new NextResponse('Invalid signature', { status: 401 });
  }

  const event = req.headers.get('x-github-event') ?? '';
  if (TRIGGER_EVENTS.has(event)) {
    try {
      const { client, taskQueue } = await getTemporal();
      await client.workflow.start('securitySync', {
        taskQueue,
        workflowId: `securitySync-webhook-${req.headers.get('x-github-delivery') ?? event}`,
      });
    } catch {
      // Temporal unreachable — the daily schedule still covers this.
    }
  }
  return NextResponse.json({ ok: true });
}
