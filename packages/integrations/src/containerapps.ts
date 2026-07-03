import { DefaultAzureCredential } from '@azure/identity';

/**
 * Restart the always-on Temporal worker Container App so it picks up new
 * Temporal settings. Invoked when Temporal integration settings are saved.
 *
 * Requires the web app's Managed Identity to hold a scoped role on the worker
 * Container App (see infra/README.md). When Azure isn't configured (local dev),
 * returns { restarted: false } so the UI can tell the admin to restart manually.
 */

export interface RestartResult {
  restarted: boolean;
  reason?: string;
}

function config() {
  return {
    subscriptionId: process.env.AZURE_SUBSCRIPTION_ID,
    resourceGroup: process.env.AZURE_RESOURCE_GROUP,
    workerApp: process.env.WORKER_CONTAINERAPP_NAME ?? 'overlord-worker',
  };
}

export function containerAppsConfigured(): boolean {
  const c = config();
  return !!(c.subscriptionId && c.resourceGroup);
}

export async function restartWorker(): Promise<RestartResult> {
  const c = config();
  if (!c.subscriptionId || !c.resourceGroup) {
    return {
      restarted: false,
      reason: 'Azure not configured (local dev): restart the worker manually.',
    };
  }

  // Lazy import so local/dev builds don't need the ARM SDK loaded.
  const { ContainerAppsAPIClient } = await import('@azure/arm-appcontainers');
  const client = new ContainerAppsAPIClient(new DefaultAzureCredential(), c.subscriptionId);

  // Restart the active revision of the worker app.
  const app = await client.containerApps.get(c.resourceGroup, c.workerApp);
  const revisionName = app.latestReadyRevisionName ?? app.latestRevisionName;
  if (!revisionName) {
    return { restarted: false, reason: 'No active worker revision found.' };
  }
  await client.containerAppsRevisions.restartRevision(c.resourceGroup, c.workerApp, revisionName);
  return { restarted: true };
}
