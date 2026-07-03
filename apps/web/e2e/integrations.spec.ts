import { expect, test } from '@playwright/test';

// A minimal valid PDF byte sequence for upload tests.
const PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF',
  'utf8',
);

test('Claude settings save and show Configured', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Claude', exact: true }).click();
  await page.getByLabel('API key').fill('sk-ant-e2e-testkey');
  await page.getByRole('button', { name: 'Save Claude settings' }).click();
  await expect(page.getByText('Claude settings saved.')).toBeVisible();

  await page.reload();
  // Scope to the Claude form (other tabs may also show "Configured ✓").
  const claudeForm = page.locator('form', {
    has: page.getByRole('button', { name: 'Save Claude settings' }),
  });
  const claudeTab = page.getByRole('button', { name: 'Claude', exact: true });
  await expect(async () => {
    await claudeTab.click();
    await expect(claudeForm.getByText('Configured ✓')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
});

test('GitHub page shows an empty state before sync', async ({ page }) => {
  await page.goto('/github');
  await expect(page.getByRole('heading', { name: 'GitHub' })).toBeVisible();
  await expect(page.getByText('No repositories yet.')).toBeVisible();
});

test('the how-to wizard opens from the topbar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Guide' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Overlord' })).toBeVisible();
});

test('uploading a contract creates version 1', async ({ page }) => {
  const title = `E2E Contract ${Date.now()}`;
  await page.goto('/contracts');
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('PDF').setInputFiles({
    name: 'contract.pdf',
    mimeType: 'application/pdf',
    buffer: PDF,
  });
  await page.getByRole('button', { name: 'Upload document' }).click();

  await expect(page).toHaveURL(/\/contracts\/[0-9a-f-]+$/);
  await expect(page.getByText('Version 1')).toBeVisible();
});

test('notifications inbox lists the seeded alert and can mark it read', async ({ page }) => {
  await page.goto('/notifications');
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  const row = page.locator('li', { has: page.getByText('E2E renewal reminder') });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Mark read' }).click();
  await expect(row.getByRole('button', { name: 'Mark read' })).toHaveCount(0);
});

test('the security page shows the license exposure card', async ({ page }) => {
  await page.goto('/security');
  await expect(page.getByRole('heading', { name: 'License exposure' })).toBeVisible();
});

test('Teams notifications settings save and show Configured', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByLabel('Incoming webhook URL').fill('https://outlook.office.com/webhook/e2e-test');
  await page.getByRole('button', { name: 'Save Teams settings' }).click();
  await expect(page.getByText('Teams settings saved.')).toBeVisible();

  await page.reload();
  const teamsForm = page.locator('form', {
    has: page.getByRole('button', { name: 'Save Teams settings' }),
  });
  const teamsTab = page.getByRole('button', { name: 'Notifications', exact: true });
  await expect(async () => {
    await teamsTab.click();
    await expect(teamsForm.getByText('Configured ✓')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
});
