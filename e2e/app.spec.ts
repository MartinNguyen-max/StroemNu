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
  await expect(page.locator('.chart .bar')).toHaveCount(24);
  await expect(page.locator('.chart .bar').nth(12)).toContainText('12');
  await page.locator('.chart .bar').nth(12).click();
  await expect(page.locator('.chart .bar.quarter')).toHaveCount(4);
  await expect(page.locator('.chart .bar.quarter').nth(1)).toContainText('12:15');
  await page.getByRole('button', { name: 'Vis de næste 7 dage' }).click();
  await expect(page.getByText('Det er kun en prognose')).toBeVisible();
  await expect(page.locator('.forecast-day')).toHaveCount(7);
  await expect(page.locator('.chart.forecast').first()).toBeVisible();
});

test('uden login kan man se påmindelser og prøve indstillinger, men intet gemmes', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Dit postnummer').fill('8000');
  await page.getByRole('button', { name: 'Find netselskab' }).click();
  await page.getByRole('radio').first().click();

  await page.goto('/paamindelser');
  await expect(page.getByText('Prøv det herunder')).toBeVisible();
  await page.getByRole('button', { name: 'Vaskemaskine', exact: true }).click();
  await expect(page.getByText('Log ind for at gemme påmindelsen')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gem påmindelse' })).toHaveCount(0);

  await page.goto('/indstillinger');
  await expect(page.getByText('intet gemmes, før du')).toBeVisible();
  await page.getByRole('button', { name: 'Mørkt' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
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
  await page.getByRole('button', { name: 'Mørkt' }).click();

  await page.goto('/paamindelser');
  await page.getByRole('button', { name: 'Vaskemaskine', exact: true }).click();
  await page.locator('.option[role=radio]').first().click();
  await page.getByRole('button', { name: 'Gem påmindelse' }).click();
  await expect(page.getByText('Påmindelsen er gemt')).toBeVisible();
  await expect(page.locator('.reminder')).toContainText('Vaskemaskine');
});

test('opret konto med e-mail, log ud og log ind igen', async ({ page }) => {
  const email = `test-${Date.now()}@example.com`;
  await page.goto('/indstillinger');
  await page.getByRole('button', { name: 'Opret konto med e-mail' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Adgangskode').fill('hemmelig-kode');
  await page.getByRole('button', { name: 'Opret konto', exact: true }).click();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole('button', { name: 'Log ud' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Adgangskode').fill('forkert-kode');
  await page.getByRole('button', { name: 'Log ind', exact: true }).click();
  await expect(page.getByText('Forkert e-mail eller adgangskode.')).toBeVisible();
  await page.getByLabel('Adgangskode').fill('hemmelig-kode');
  await page.getByRole('button', { name: 'Log ind', exact: true }).click();
  await expect(page.getByText(email)).toBeVisible();
});
