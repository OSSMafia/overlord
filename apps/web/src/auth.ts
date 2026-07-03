import type { AppRole } from '@overlord/core';
import { getDb, schema, settings } from '@overlord/db';
import { eq, sql } from 'drizzle-orm';
import NextAuth from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';
import { e2eBypassEnabled } from '@/lib/e2e';

// Fail loud if the test auth bypass is somehow active at boot. It is inert once
// a real identity provider is configured (see e2eBypassEnabled), but surface it
// unmistakably so it can never be mistaken for a real deployment.
if (e2eBypassEnabled()) {
  console.warn(
    '⚠️  E2E_BYPASS_AUTH is ACTIVE — every request is treated as a synthetic owner. ' +
      'This is for local dev / e2e only and must NEVER run in production.',
  );
}

/** Refresh the delegated Graph access token in place using the refresh token. */
async function refreshGraphToken(token: JWT): Promise<void> {
  try {
    const issuer = process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER ?? '';
    const tenant = issuer.match(/login\.microsoftonline\.com\/([^/]+)/)?.[1] ?? 'common';
    const res = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.AUTH_MICROSOFT_ENTRA_ID_ID ?? '',
        client_secret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET ?? '',
        grant_type: 'refresh_token',
        refresh_token: (token.graphRefreshToken as string) ?? '',
        scope: 'openid profile email offline_access User.Read Calendars.Read',
      }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    token.graphAccessToken = data.access_token;
    token.graphExpiresAt = Date.now() + data.expires_in * 1000;
    if (data.refresh_token) token.graphRefreshToken = data.refresh_token;
  } catch {
    // leave the stale token; the calendar query will fail gracefully
  }
}

/**
 * Auth.js v5 with Microsoft Entra ID. JWT sessions (no adapter). The signIn
 * callback enforces the app_users allowlist: a login is rejected unless an
 * active row matches the Entra identity. Role is carried in the JWT for RBAC.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt' },
  trustHost: true,
  providers: [
    MicrosoftEntraID({
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
      // Delegated calendar read for the contractor-meetings feature.
      authorization: {
        params: { scope: 'openid profile email offline_access User.Read Calendars.Read' },
      },
    }),
  ],
  pages: { signIn: '/login' },
  callbacks: {
    async signIn({ user, profile }) {
      const email = user.email ?? profile?.email;
      if (!email) return false;

      const db = getDb();
      const oid = (profile?.oid as string | undefined) ?? undefined;
      const rows = await db
        .select()
        .from(schema.appUsers)
        .where(eq(schema.appUsers.email, email))
        .limit(1);
      const appUser = rows[0];

      if (!appUser) {
        // First-run: atomically claim ownership. The guarded INSERT…SELECT…WHERE
        // NOT EXISTS lets only one concurrent first sign-in win the owner slot —
        // a count()-then-insert would let two simultaneous logins both become owner.
        const claimed = (await db.execute(sql`
          insert into ${schema.appUsers} (email, name, role, status, entra_object_id, last_login_at)
          select ${email}, ${user.name ?? email}, 'owner', 'active', ${oid ?? null}, now()
          where not exists (select 1 from ${schema.appUsers})
          returning id
        `)) as unknown as Array<{ id: string }>;
        const createdId = claimed[0]?.id;
        if (!createdId) return false; // someone else already initialized → not allowlisted
        await settings.markInitialized(createdId);
        return true;
      }

      if (appUser.status !== 'active') return false; // deactivated → deny

      // Record the Entra object id + last login on subsequent sign-ins.
      await db
        .update(schema.appUsers)
        .set({ lastLoginAt: new Date(), entraObjectId: oid ?? appUser.entraObjectId })
        .where(eq(schema.appUsers.id, appUser.id));
      return true;
    },
    async jwt({ token, user, account }) {
      if (user?.email) {
        const db = getDb();
        const rows = await db
          .select({ id: schema.appUsers.id, role: schema.appUsers.role })
          .from(schema.appUsers)
          .where(eq(schema.appUsers.email, user.email))
          .limit(1);
        if (rows[0]) {
          token.appUserId = rows[0].id;
          token.role = rows[0].role;
        }
      }
      // Capture Graph tokens on sign-in; refresh when expired.
      if (account) {
        token.graphAccessToken = account.access_token;
        token.graphRefreshToken = account.refresh_token;
        token.graphExpiresAt = account.expires_at ? account.expires_at * 1000 : undefined;
      } else if (
        token.graphExpiresAt &&
        Date.now() > (token.graphExpiresAt as number) - 60_000 &&
        token.graphRefreshToken
      ) {
        await refreshGraphToken(token);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.appUserId = token.appUserId as string;
        session.user.role = (token.role as AppRole) ?? 'viewer';
      }
      session.graphAccessToken = token.graphAccessToken as string | undefined;
      return session;
    },
  },
});
