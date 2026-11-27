import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';
export const PASSWORD = 'Cestovatel123';

export interface Traveler {
  id: number;
  email: string;
  username: string;
  token: string;
}

let sequence = 0;
// jedinečné jméno pro každý běh, aby se testy navzájem neovlivňovaly
export const uniqueName = (prefix: string) => `${prefix}${Date.now().toString(36).slice(-5)}${sequence++}`;

// registrace přes API (rychlá příprava dat pro scénáře, které netestují samotnou registraci)
export const registerViaApi = async (request: APIRequestContext, prefix: string): Promise<Traveler> => {
  const username = uniqueName(prefix);
  const email = `${username}@e2e.test`;
  const response = await request.post(`${API_URL}/api/users/register`, {
    data: { email, password: PASSWORD, username, fullName: `E2E ${prefix}`, language: 'cs' },
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  return { id: body.id, email, username, token: body.token };
};

// přihlášení přes formulář na úvodní stránce
export const loginViaUi = async (page: Page, traveler: Traveler) => {
  await page.goto('/');
  await page.locator('#auth-section').scrollIntoViewIfNeeded();
  await page.locator('input[name="email"]').fill(traveler.email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('.auth-form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/map$/);
};

// odpověď Open-Meteo se stálými hodnotami, aby test počasí nezávisel na skutečném počasí ani síti
export const mockWeather = async (page: Page) => {
  const hours = Array.from({ length: 48 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 10, 27, i));
    return date.toISOString().slice(0, 13) + ':00';
  });
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({
    json: {
      current: { time: '2026-11-27T12:15', temperature_2m: 21.4, apparent_temperature: 20.1, relative_humidity_2m: 55,
        wind_speed_10m: 9.8, weather_code: 0, is_day: 1 },
      hourly: { time: hours, temperature_2m: hours.map(() => 20), weather_code: hours.map(() => 1), is_day: hours.map(() => 1) },
      daily: {
        time: ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'],
        weather_code: [0, 1, 3, 61, 0, 2, 71],
        temperature_2m_max: [23, 22, 19, 17, 20, 21, 5],
        temperature_2m_min: [14, 13, 12, 10, 11, 12, -2],
        sunrise: Array(7).fill('2026-11-27T06:31'), sunset: Array(7).fill('2026-11-27T16:45'),
        uv_index_max: Array(7).fill(3), precipitation_probability_max: [0, 10, 20, 80, 0, 10, 60],
      },
    },
  }));
};
