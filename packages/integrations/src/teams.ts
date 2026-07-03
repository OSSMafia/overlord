/**
 * Post alerts to a Microsoft Teams channel via an Incoming Webhook URL.
 * The webhook URL is a bearer secret (stored write-only in settings). We send a
 * legacy MessageCard payload, which every Teams webhook connector accepts.
 */

export async function postToTeams(
  webhookUrl: string,
  title: string,
  body: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const card = {
    '@type': 'MessageCard',
    '@context': 'https://schema.org/extensions',
    themeColor: '2563EB',
    summary: title,
    title,
    text: body ?? '',
  };
  const res = await fetchImpl(webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(card),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Teams webhook failed: ${res.status} ${detail}`);
  }
}
