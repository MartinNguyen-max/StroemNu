import { expect, test } from '@playwright/test';

test.beforeAll(async ({ request }) => {
  // Kør datajobbet én gang, så der er priser og tariffer i den lokale database.
  await request.get('http://127.0.0.1:8787/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*');
  await expect
    .poll(
      async () =>
        (await (await request.get('http://127.0.0.1:8787/api/status')).json()).pricesUntil,
      { timeout: 30_000 },
    )
    .not.toBeNull();
});

test('ny bruger vælger postnummer og ser prisen lige nu', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Dit postnummer').fill('8000');
  await page.getByRole('button', { name: 'Find netselskab' }).click();
  await page.getByRole('radio').first().click();
  await expect(page.locator('.now-price')).toContainText('kr./kWh');
  await expect(page.getByRole('heading', { name: 'I dag' })).toBeVisible();
  await page.getByRole('button', { name: 'Kvarter' }).click();
  await expect(page.locator('.hours li').first()).toContainText(':');
});

test('påmindelser og indstillinger er låst uden login', async ({ page }) => {
  await page.goto('/paamindelser');
  await expect(page.getByText('Log ind for at oprette påmindelser')).toBeVisible();
  await page.goto('/indstillinger');
  await expect(page.getByText('Kræver login')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Linje' })).toBeDisabled();
});

test('opret konto med passkey og gem en påmindelse', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  await page.goto('/');
  await page.getByLabel('Dit postnummer').fill('2100');
  await page.getByRole('button', { name: 'Find netselskab' }).click();
  await page.getByRole('radio').first().click();

  await page.goto('/indstillinger');
  await page.getByRole('button', { name: 'Opret konto med passkey' }).click();
  await expect(page.getByText('Du er logget ind', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Linje' }).click();

  await page.goto('/paamindelser');
  await page.getByRole('button', { name: 'Vaskemaskine', exact: true }).click();
  await page.locator('.option[role=radio]').first().click();
  await page.getByRole('button', { name: 'Gem påmindelse' }).click();
  await expect(page.getByText('Påmindelsen er gemt')).toBeVisible();
  await expect(page.locator('.reminder')).toContainText('Vaskemaskine');
});
