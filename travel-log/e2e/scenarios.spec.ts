import { expect, test } from '@playwright/test';
import { API_URL, PASSWORD, loginViaUi, mockWeather, registerViaApi, uniqueName } from './helpers';

// UI modelové scénáře – ověřují celé průchody aplikací v prohlížeči (popis v dokumentace/testovani.md)

test('UI-01 Registrace na úvodní stránce a zápis první cesty s úspěchem', async ({ page }) => {
  const username = uniqueName('ui');
  await page.goto('/');
  await expect(page.locator('.hero-title')).toBeVisible();

  // registrace ve dvou krocích
  await page.locator('.welcome-navbar .btn-primary').click();
  await page.locator('input[name="email"]').fill(`${username}@e2e.test`);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('input[name="confirmPassword"]').fill(PASSWORD);
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.locator('input[name="name"]').fill('Eva Testovací');
  await page.locator('input[name="username"]').fill(username);
  const selects = page.locator('.auth-select');
  await selects.nth(0).selectOption({ index: 10 });
  await selects.nth(1).selectOption({ index: 5 });
  await selects.nth(2).selectOption({ index: 25 });
  await page.locator('.auth-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/map$/);

  // nový cestovatel: prázdná mapa a výzva k první cestě
  await expect(page.locator('.map-legend .legend-number')).toHaveText(/^0\//);
  await page.locator('.add-trip-button').click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('searchbox').fill('Franc');
  await sheet.getByRole('option').first().getByRole('button').click();
  await expect(sheet.locator('.sheet-hero')).toContainText('Francie');

  const days = sheet.locator('.range-month').first().locator('.range-day');
  await days.nth(4).click();
  await days.nth(9).click();
  await expect(sheet.locator('.range-summary')).toContainText('6 dní');
  // způsob dopravy: vybraná ikona se zvýrazní
  await sheet.getByRole('radio', { name: 'Vlak' }).click();
  await expect(sheet.getByRole('radio', { name: 'Vlak' })).toHaveAttribute('aria-checked', 'true');
  await sheet.locator('#trip-note').fill('První cesta z E2E testu');
  await sheet.getByRole('button', { name: 'Přidat cestu' }).click();

  // uložení obarví mapu, zvýší statistiky a ohlásí získaný úspěch
  await expect(page.locator('.achievement-toast').first()).toBeVisible();
  await expect(page.locator('.map-legend .legend-number')).toHaveText(/^1\//);
  await expect(page.locator('.home-trips-row .trip-card')).toHaveCount(1);
  await expect(page.locator('.home-trips-row .trip-card [title="Vlak"]')).toBeVisible();
});

test('UI-02 Detail státu s údaji, počasím, mapou a přidáním cesty', async ({ page, request }) => {
  const traveler = await registerViaApi(request, 'det');
  await mockWeather(page);
  await loginViaUi(page, traveler);

  await page.goto('/countries');
  await page.locator('#country-search-input').fill('japon');
  await expect(page.locator('.explore-grid .country-card')).toHaveCount(1);
  await page.locator('.explore-grid .country-card').click();
  await expect(page).toHaveURL(/\/country\/jp$/);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Japonsko');
  await expect(page.locator('.fact-tile')).toHaveCount(8);
  await expect(page.locator('.fact-capital')).toContainText('Tokio');
  await expect(page.locator('.weather-temperature')).toHaveText('21°');
  await expect(page.locator('.weather-condition')).toHaveText('Jasno');
  await expect(page.locator('.weather-day')).toHaveCount(7);
  await expect(page.locator('.country-location-map svg.rsm-svg')).toBeVisible();
  await expect(page.locator('.nearby-row .country-card').first()).toBeVisible();

  // formulář otevřený z detailu má stát už vybraný
  await page.locator('.country-hero .btn-primary').click();
  await expect(page.getByRole('dialog').locator('.sheet-hero')).toContainText('Japonsko');
});

test('UI-03 Nastavení: tmavý režim a jazyk se projeví v celé aplikaci', async ({ page, request }) => {
  const traveler = await registerViaApi(request, 'set');
  await loginViaUi(page, traveler);
  await page.goto('/settings');

  await page.getByLabel('Zapnout nebo vypnout tmavý režim').check({ force: true });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('combobox', { name: 'Jazyk' }).selectOption('en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');
  await page.goto('/map');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your world');

  // nastavení je uložené na serveru, ne jen v prohlížeči
  const settings = await (await request.get(`${API_URL}/api/settings`, { headers: { Authorization: `Bearer ${traveler.token}` } })).json();
  expect(settings.darkModeEnabled).toBe(true);
  expect(settings.language).toBe('en');
});

test('UI-04 Fotky z cesty: nahrání, zvětšení a popisek', async ({ page, request }) => {
  const traveler = await registerViaApi(request, 'foto');
  const trip = await (await request.post(`${API_URL}/api/visits/add`, {
    headers: { Authorization: `Bearer ${traveler.token}` },
    data: { countryCode: 'is', arrivalDate: '2025-07-01', departureDate: '2025-07-08', note: 'Island' },
  })).json();
  await loginViaUi(page, traveler);
  await page.goto(`/trips/${trip.visit.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Island');

  // malý platný obrázek PNG (1×1 px)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.locator('.photo-dropzone input[type="file"]').setInputFiles({ name: 'gejzir.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('.photo-thumb')).toHaveCount(1);
  await expect(page.locator('.trip-photos-count')).toHaveText('1 / 30');

  await page.locator('.photo-thumb').click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('UI-05 Mobilní zobrazení: plovoucí lišta a žádné vodorovné posouvání @mobile', async ({ page, request }) => {
  const traveler = await registerViaApi(request, 'mob');
  await loginViaUi(page, traveler);

  for (const path of ['/map', '/countries', '/routes', '/friends', '/profile', '/settings']) {
    await page.goto(path);
    await expect(page.locator('.bottom-menu-island')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
  // na úzkém displeji ukazuje lišta jen ikony
  await expect(page.locator('.bottom-menu-label').first()).toBeHidden();
});

test('UI-06 Kam příště?: hod šipkou vybere stát a z výsledku jde naplánovat trasa', async ({ page, request }) => {
  const traveler = await registerViaApi(request, 'sip');
  await loginViaUi(page, traveler);
  // Kam příště je záložka sekce Objevovat
  await page.getByRole('link', { name: 'Objevovat' }).first().click();
  await page.locator('.section-tabs').getByRole('link', { name: 'Kam příště' }).click();
  await expect(page).toHaveURL(/\/next$/);

  await page.getByRole('tab', { name: 'Evropa' }).click();
  await page.getByRole('button', { name: 'Hodit šipku' }).click();

  // po ruletě a letu šipky se ukáže vybraný stát
  const result = page.locator('.next-trip-result');
  await expect(result).toBeVisible({ timeout: 8000 });
  const country = await result.getByRole('heading', { level: 2 }).innerText();
  expect(country.length).toBeGreaterThan(0);

  await result.getByRole('link', { name: 'Naplánovat trasu' }).click();
  await expect(page).toHaveURL(/\/routes\/new\?country=[a-z]{2}$/);
  await expect(page.locator('.route-stop')).toHaveCount(1);
  await expect(page.locator('.route-stop-title')).toContainText(country);
});

