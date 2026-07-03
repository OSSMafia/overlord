import type { settings } from '@overlord/db';

type TemporalSettings = Awaited<ReturnType<typeof settings.loadTemporalConfig>>;

/**
 * Build Temporal connection options from resolved settings. Temporal Cloud uses
 * an API key over TLS; the local dev server needs neither. Config is resolved
 * from the DB (see @overlord/db settings.loadTemporalConfig) with an env
 * fallback for first boot before Temporal is configured in the UI.
 */
export function connectionOptionsFrom(cfg: TemporalSettings) {
  if (cfg.apiKey) {
    return {
      address: cfg.address,
      tls: true,
      apiKey: cfg.apiKey,
      metadata: { 'temporal-namespace': cfg.namespace },
    } as const;
  }
  return { address: cfg.address } as const;
}
