import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { containerAppsConfigured, restartWorker } from './containerapps';

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});
beforeEach(() => {
  delete process.env.AZURE_SUBSCRIPTION_ID;
  delete process.env.AZURE_RESOURCE_GROUP;
});

describe('restartWorker (no Azure)', () => {
  it('reports not configured', () => {
    expect(containerAppsConfigured()).toBe(false);
  });

  it('returns a manual-restart result instead of throwing', async () => {
    const res = await restartWorker();
    expect(res.restarted).toBe(false);
    expect(res.reason).toMatch(/manually/i);
  });
});
