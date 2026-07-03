import { can } from '@overlord/core';
import { settings } from '@overlord/db';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/session';

/**
 * GitHub App Manifest callback. Two entry points:
 *  - `?code=…`            → exchange for App id + PEM + webhook secret, store them.
 *  - `?installation_id=…` → the org install redirect; store the installation id.
 *
 * Both branches write integration credentials, so they require the same
 * capability as the Settings actions (admin+); a viewer must not be able to
 * rotate the org's GitHub App key by replaying a manifest code.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL('/login', req.url));
  if (!can(user.role, 'manage_integrations')) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const installationId = url.searchParams.get('installation_id');

  if (code) {
    const res = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, {
      method: 'POST',
      headers: { accept: 'application/vnd.github+json' },
    });
    if (!res.ok) {
      return NextResponse.redirect(new URL('/settings?github=error', req.url));
    }
    const app = (await res.json()) as {
      id: number;
      pem: string;
      webhook_secret: string;
      html_url: string;
      owner?: { login?: string };
    };

    const integrationId = await settings.upsertIntegration(
      'github',
      { appId: String(app.id), org: app.owner?.login ?? '' },
      user.appUserId,
      true,
    );
    await settings.setSecret(integrationId, 'github', 'private_key', app.pem);
    if (app.webhook_secret) {
      await settings.setSecret(integrationId, 'github', 'webhook_secret', app.webhook_secret);
    }
    // Send the user to install the freshly-created App on their org.
    return NextResponse.redirect(`${app.html_url}/installations/new`);
  }

  if (installationId) {
    const integ = await settings.getIntegration('github');
    if (integ) {
      await settings.upsertIntegration(
        'github',
        { ...integ.config, installationId },
        user.appUserId,
        true,
      );
    }
    return NextResponse.redirect(new URL('/settings?github=installed', req.url));
  }

  return NextResponse.redirect(new URL('/settings', req.url));
}
