import { expect, test } from '@playwright/test';

// Runs with E2E_BYPASS_AUTH=1 so the app treats us as an authed owner.

test('health endpoint reports ok', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body.status).toBe('ok');
});

test('dashboard renders headline tiles', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('Monthly spend')).toBeVisible();
  await expect(page.getByText('Open CVEs')).toBeVisible();
});

test('can navigate to vendors and open the create form', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Vendors' }).click();
  await expect(page.getByRole('heading', { name: 'Vendors' })).toBeVisible();

  await page.getByRole('link', { name: 'New vendor' }).click();
  await expect(page.getByRole('heading', { name: 'New vendor' })).toBeVisible();
  await expect(page.getByLabel('Name')).toBeVisible();
});

test('creating a vendor adds it to the list', async ({ page }) => {
  const name = `Playwright Vendor ${Date.now()}`;
  await page.goto('/vendors/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Category').fill('Testing');
  await page.getByRole('button', { name: 'Create vendor' }).click();

  await expect(page).toHaveURL('/vendors');
  await expect(page.getByText(name)).toBeVisible();
});
