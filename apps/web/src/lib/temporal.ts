import 'server-only';
import { settings } from '@overlord/db';
import type { ScheduleSpec } from '@overlord/db';
import { Client, Connection, ScheduleOverlapPolicy } from '@temporalio/client';

/**
 * Temporal client for triggering workflows from server actions. Connection
 * settings are resolved from the DB (env fallback for first boot), matching the
 * worker. Cached after first connect.
 */
let clientPromise: Promise<{ client: Client; taskQueue: string }> | null = null;

async function connect() {
  const cfg = await settings.loadTemporalConfig();
  const connectionOptions = cfg.apiKey
    ? {
        address: cfg.address,
        tls: true,
        apiKey: cfg.apiKey,
        metadata: { 'temporal-namespace': cfg.namespace },
      }
    : { address: cfg.address };
  const connection = await Connection.connect(connectionOptions);
  const client = new Client({ connection, namespace: cfg.namespace });
  return { client, taskQueue: cfg.taskQueue };
}

export async function getTemporal(): Promise<{ client: Client; taskQueue: string }> {
  clientPromise ??= connect();
  return clientPromise;
}

/** Drop the cached client so the next call reconnects with fresh settings. */
export function resetTemporalClient(): void {
  clientPromise = null;
}

/**
 * Register/update Temporal Schedules from the stored config (idempotent). Each
 * spec maps to a cron schedule that starts its workflow on the task queue;
 * disabled specs are paused. Reachability failures degrade gracefully.
 */
export async function syncTemporalSchedules(
  specs: ScheduleSpec[],
): Promise<{ registered: number; error?: string }> {
  let client: Client;
  let taskQueue: string;
  try {
    ({ client, taskQueue } = await getTemporal());
  } catch (e) {
    return { registered: 0, error: e instanceof Error ? e.message : String(e) };
  }

  for (const s of specs) {
    const scheduleId = `overlord-${s.name}`;
    const spec = { cronExpressions: [s.cron], timezone: s.timezone };
    const handle = client.schedule.getHandle(scheduleId);
    try {
      await handle.describe();
      await handle.update((prev) => ({ ...prev, spec }));
      if (s.enabled) await handle.unpause();
      else await handle.pause();
    } catch {
      await client.schedule.create({
        scheduleId,
        spec,
        action: {
          type: 'startWorkflow',
          workflowType: s.name,
          taskQueue,
          workflowId: `${s.name}-scheduled`,
          args: [],
        },
        state: { paused: !s.enabled },
        policies: { overlap: ScheduleOverlapPolicy.SKIP },
      });
    }
  }
  return { registered: specs.length };
}
