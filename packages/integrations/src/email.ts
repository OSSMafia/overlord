/**
 * Outbound email via Microsoft Graph `sendMail`. Used by the worker's
 * renewalReminders and CVE-alert workflows. Auth is app-only via Managed
 * Identity (`DefaultAzureCredential`) with the Graph `Mail.Send` application
 * permission granted to the worker's identity; the sender mailbox comes from DB
 * settings. `consoleEmailClient` is the local-dev fallback when no sender /
 * tenant is configured.
 */

const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';

export interface EmailMessage {
  to: string[];
  subject: string;
  /** HTML body. */
  html: string;
}

export interface EmailClient {
  send(message: EmailMessage): Promise<void>;
}

export interface GraphEmailConfig {
  /** Sender mailbox — resolved from DB settings (getGraphSenderAddress), not env. */
  senderAddress: string;
  tenantId: string;
  clientId?: string;
}

/**
 * Build Graph email config. The sender address is passed in (resolved from DB
 * settings by the caller); tenant/client come from env/Managed Identity.
 */
export function resolveGraphConfig(
  senderAddress: string,
  env: NodeJS.ProcessEnv = process.env,
): GraphEmailConfig {
  const tenantId = env.AZURE_TENANT_ID;
  if (!senderAddress || !tenantId) {
    throw new Error('Graph email is not configured (need a sender address and AZURE_TENANT_ID).');
  }
  return { senderAddress, tenantId, clientId: env.AZURE_CLIENT_ID };
}

/**
 * Real Graph client: acquires an app-only token via Managed Identity and POSTs
 * to `/users/{sender}/sendMail`. Same raw-fetch shape as graph.ts.
 */
export function createGraphEmailClient(
  config: GraphEmailConfig,
  fetchImpl: typeof fetch = fetch,
): EmailClient {
  return {
    async send(message) {
      const { DefaultAzureCredential } = await import('@azure/identity');
      const token = await new DefaultAzureCredential().getToken(
        'https://graph.microsoft.com/.default',
      );
      if (!token) throw new Error('Failed to acquire a Microsoft Graph token');
      const res = await fetchImpl(
        `${GRAPH_BASE}/users/${encodeURIComponent(config.senderAddress)}/sendMail`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${token.token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              subject: message.subject,
              body: { contentType: 'HTML', content: message.html },
              toRecipients: message.to.map((address) => ({ emailAddress: { address } })),
            },
            saveToSentItems: false,
          }),
        },
      );
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`Graph sendMail failed: ${res.status} ${detail}`);
      }
    },
  };
}

/**
 * Pick the email client for the current environment: the real Graph client when
 * a sender address and tenant are configured, else a console logger (local dev).
 */
export function getEmailClient(
  senderAddress: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): EmailClient {
  if (senderAddress && env.AZURE_TENANT_ID) {
    return createGraphEmailClient(resolveGraphConfig(senderAddress, env));
  }
  return consoleEmailClient;
}

/** No-op client for local dev / tests: logs instead of sending. */
export const consoleEmailClient: EmailClient = {
  async send(message) {
    console.log(`[email:dev] → ${message.to.join(', ')}: ${message.subject}`);
  },
};
