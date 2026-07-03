/**
 * The app's public base URL (e.g. https://overlord.yourco.com). Provided as the
 * non-secret APP_BASE_URL variable in prod (also set as AUTH_URL for Auth.js);
 * falls back to localhost for dev. Used server-side wherever an absolute URL is
 * required — GitHub App manifest URLs, redirects, links in emails.
 */
export function getBaseUrl(): string {
  return (process.env.APP_BASE_URL ?? process.env.AUTH_URL ?? 'http://localhost:3000').replace(
    /\/$/,
    '',
  );
}
