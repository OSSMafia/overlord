import { expect, test } from '@playwright/test';

// E2E_BYPASS_AUTH=1 → treated as owner; global-setup marks setup complete.

test('setup form saves and redirects to the dashboard', async ({ page }) => {
  await page.goto('/setup');
  await expect(page.getByRole('heading', { name: 'Welcome to Overlord' })).toBeVisible();
  await page.getByLabel('Notification sender address').fill('alerts@example.com');
  await page.getByRole('button', { name: 'Finish setup' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('general settings persist', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByLabel('CVE alert minimum severity').selectOption('critical');
  await page.getByLabel('Reporting currency').fill('USD');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
});

test('github integration stores encrypted secrets and shows Configured', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'GitHub' }).click();
  await page.getByLabel('App ID').fill('123456');
  await page.getByLabel('Installation ID').fill('654321');
  await page.getByLabel('Organization').fill('acme-corp');
  await page
    .getByLabel('Private key (PEM)')
    .fill('-----BEGIN RSA PRIVATE KEY-----\nMIIfake\n-----END RSA PRIVATE KEY-----');
  await page.getByRole('button', { name: 'Save GitHub settings' }).click();
  await expect(page.getByText('GitHub integration saved.')).toBeVisible();

  // Reload → the private key now reads as configured (write-only, never echoed).
  await page.reload();
  await page.getByRole('button', { name: 'GitHub' }).click();
  await expect(page.getByText('Configured ✓').first()).toBeVisible();
});
