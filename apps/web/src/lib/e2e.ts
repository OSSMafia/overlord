/**
 * Fixed id for the synthetic e2e owner. Kept in its own dependency-free module
 * so the Playwright global-setup (plain Node) can import it without pulling in
 * next-auth or the `@/` path alias.
 */
export const E2E_USER_ID = '00000000-0000-0000-0000-0000000000e2';

/**
 * Whether the synthetic-owner auth bypass is active. Honored ONLY when
 * E2E_BYPASS_AUTH=1 AND no real identity provider is configured. Every real
 * deployment sets AUTH_MICROSOFT_ENTRA_ID_ID, so the bypass is inert in
 * production even if the env var were accidentally (or maliciously) set — it
 * cannot be used to skip Entra sign-in on a live instance. Edge-safe (only reads
 * process.env), so proxy.ts can call it.
 */
export function e2eBypassEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.E2E_BYPASS_AUTH === '1' && !env.AUTH_MICROSOFT_ENTRA_ID_ID;
}
