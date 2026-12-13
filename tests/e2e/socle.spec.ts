import { expect, test } from '@playwright/test';

test('l’application démarre et la base répond', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('Votre parcours');
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: 'ok', database: 'ok' });
});

test('les en-têtes de sécurité sont présents', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['content-security-policy']).toContain("'strict-dynamic'");
  expect(headers['x-powered-by']).toBeUndefined();
});
