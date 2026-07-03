import 'dotenv/config';
import { settings } from '@overlord/db';
import { NativeConnection, Worker } from '@temporalio/worker';
import * as activities from './activities';
import { connectionOptionsFrom } from './config';

/**
 * Always-on Temporal worker (deployed as its own Container App). Polls the
 * task queue and executes workflows + activities. Temporal connection settings
 * are resolved from the DB (env fallback for first boot); the web app restarts
 * this Container App revision when those settings change.
 */
async function run() {
  const cfg = await settings.loadTemporalConfig();
  const connection = await NativeConnection.connect(connectionOptionsFrom(cfg));

  const worker = await Worker.create({
    connection,
    namespace: cfg.namespace,
    taskQueue: cfg.taskQueue,
    workflowsPath: new URL('./workflows.ts', import.meta.url).pathname,
    activities,
  });

  console.log(`Overlord worker polling "${cfg.taskQueue}" on ${cfg.namespace} (${cfg.address})…`);
  await worker.run();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
