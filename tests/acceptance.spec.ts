import { randomUUID } from 'node:crypto';
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

/** Acceptance targets from PROJECT-CONTRACT.md; real UI/API, no route mocks.
 * Run against an isolated, migrated/seeded local database. Auth creates unique
 * ordinary users; it never needs admin credentials or publishes a listing.
 */
type Property = {
  id: string; slug: string; title: string; category: string; price: number;
  landArea: number; regency: string; district: string; village: string;
  certificate: string; status: string; demo: boolean;
  advertiser: { id: string; name: string; verified: boolean; [key: string]: unknown };
};
type SearchResult = { items: Property[]; total: number; page: number; pages: number };
const uniqueEmail = () => `acceptance-${randomUUID()}@example.com`;
const password = 'Acceptance-Only!29x';
const emailField = (page: Page) => page.getByRole('textbox', { name: /e-?mail/i });
const passwordField = (page: Page) => page.getByLabel(/kata sandi|password/i).first();
const loginButton = (page: Page) => page.getByRole('button', { name: /masuk|log\s?in/i }).first();

async function search(request: APIRequestContext, params: Record<string, string | number> = {}) {
  const response = await request.get('/api/properties', { params });
  expect(response.ok(), `GET ${response.url()} returned ${response.status()}`).toBeTruthy();
  const body: SearchResult = await response.json();
  expect(Array.isArray(body.items)).toBe(true);
  expect(Number.isInteger(body.total)).toBe(true);
  expect(body.total).toBeGreaterThanOrEqual(body.items.length);
  expect(body.page).toBeGreaterThanOrEqual(1);
  expect(Number.isInteger(body.pages)).toBe(true);
  return body;
}

async function fixtureProperty(request: APIRequestContext) {
  const result = await search(request, { limit: 12 });
  expect(result.items.length, 'Acceptance requires at least one seeded, published demo listing').toBeGreaterThan(0);
  return result.items[0];
}

async function bootstrapUser(request: APIRequestContext) {
  const response = await request.get('/api/bootstrap');
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  expect(body).toHaveProperty('user');
  return body.user;
}

function actionResponse(page: Page, action: string) {
  return page.waitForResponse((response) => {
    if (!new URL(response.url()).pathname.endsWith('/api/action') || response.request().method() !== 'POST') return false;
    try { return response.request().postDataJSON()?.action === action; } catch { return false; }
  });
}

async function login(page: Page, email: string) {
  await page.goto('/masuk');
  await emailField(page).fill(email);
  await passwordField(page).fill(password);
  const responsePromise = actionResponse(page, 'login');
  await loginButton(page).click();
  const response = await responsePromise;
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).ok).toBe(true);
  await expect.poll(async () => (await bootstrapUser(page.request))?.email).toBe(email);
}

async function expectAuthGate(page: Page, route: string) {
  await page.goto(route);
  await expect.poll(async () => {
    if (/\/masuk(?:[/?#]|$)/.test(page.url())) return true;
    return await page.getByRole('heading', { name: /masuk|log\s?in|akses ditolak|tidak (?:memiliki|punya) akses|403|autentikasi|perlu masuk/i }).first().isVisible()
      || await page.getByText(/silakan masuk|silahkan masuk|harus (?:login|masuk)|akses (?:ditolak|terbatas)|tidak berwenang|unauthorized|forbidden/i).first().isVisible();
  }, { message: `${route} must redirect to login or show an explicit access-denied screen` }).toBe(true);
  await expect(page.getByRole('heading', { name: /total pengguna|manajemen pengguna|kelola pengguna|moderasi (?:iklan|properti)|ringkasan dashboard|statistik (?:akun|iklan)|iklan saya/i })).toHaveCount(0);
}

test('homepage search submits a real keyword to the public listing route', async ({ page, request }) => {
  const property = await fixtureProperty(request);
  const keyword = property.title.split(/\s+/).find((word) => word.length > 3) || property.title;
  await page.goto('/');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const field = page.getByRole('textbox', { name: /cari|pencarian|kata kunci|lokasi|properti/i })
    .or(page.getByRole('searchbox'))
    .or(page.getByPlaceholder(/cari|lokasi|kata kunci/i)).first();
  await field.fill(keyword);
  await page.getByRole('button', { name: /cari|search|temukan/i }).first().click();
  await expect(page).toHaveURL(/\/properti(?:\?|$)/);
  expect(new URL(page.url()).searchParams.get('q')).toBe(keyword);
  await expect(page.getByRole('link', { name: new RegExp(escapeRegex(property.title), 'i') }).first()).toBeVisible();
});

function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

test('listing navigation opens the actual property detail and labels demo data', async ({ page, request }) => {
  const property = await fixtureProperty(request);
  await page.goto(`/properti?q=${encodeURIComponent(property.title)}`);
  // Href identifies the chosen result without depending on card layout/accessibility text.
  await page.locator(`a[href="/properti/${property.slug}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/properti/${escapeRegex(property.slug)}(?:[?#]|$)`));
  await expect(page.getByRole('heading', { level: 1, name: property.title })).toBeVisible();
  await expect(page.getByText(/Rp\s*[\d.]+/).first()).toBeVisible();
  if (property.demo) await expect(page.getByText(/demo|contoh/i).first()).toBeVisible();
  const response = await request.get(`/api/properties/${encodeURIComponent(property.slug)}`);
  expect(response.ok()).toBeTruthy();
  const detail = await response.json();
  expect(detail.property.id).toBe(property.id);
  expect(Array.isArray(detail.similar)).toBe(true);
  // Public advertisers never expose private contact/document fields.
  for (const key of ['phone', 'email', 'documents', 'documentIds']) {
    expect(detail.property.advertiser).not.toHaveProperty(key);
  }
});

test('disclaimer explains platform role, verification limits and buyer diligence', async ({ page }) => {
  await page.goto('/disclaimer');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(main).toContainText(/bukan.{0,100}(?:broker|perantara|agen|transaksi|penerima pembayaran)|tidak.{0,100}(?:broker|perantara|menerima pembayaran)/i);
  await expect(main).toContainText(/verifikasi|terverifikasi/i);
  await expect(main).toContainText(/bukan.{0,100}jaminan|tidak.{0,100}menjamin/i);
  await expect(main).toContainText(/legalitas|sertifikat|kepemilikan/i);
  await expect(main).toContainText(/pemeriksaan|periksa|pengecekan|due diligence|survei|notaris|PPAT/i);
});

for (const route of ['/syarat-ketentuan', '/kebijakan-privasi']) {
  test(`legal document ${route} renders substantive content`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.ok()).toBeTruthy();
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 1 })).toBeVisible();
    expect((await main.innerText()).trim().length).toBeGreaterThan(250);
  });
}

test('login form rejects invalid credentials without creating a session', async ({ page }) => {
  await page.goto('/masuk');
  await emailField(page).fill(uniqueEmail());
  await passwordField(page).fill(password);
  const responsePromise = actionResponse(page, 'login');
  await loginButton(page).click();
  const response = await responsePromise;
  expect(response.status()).toBeGreaterThanOrEqual(400);
  expect(response.status()).toBeLessThan(500);
  await expect(page.getByText(/salah|tidak (?:valid|ditemukan|sesuai)|gagal|invalid|incorrect|kredensial/i).first()).toBeVisible();
  expect(await bootstrapUser(page.request)).toBeNull();
});

test('registration cannot proceed without business terms consent', async ({ page }) => {
  await page.goto('/daftar');
  await page.getByRole('textbox', { name: /nama/i }).first().fill('QA Tanpa Persetujuan');
  await emailField(page).fill(uniqueEmail());
  const passwordInputs = page.locator('input[type="password"]');
  for (let i = 0; i < await passwordInputs.count(); i++) await passwordInputs.nth(i).fill(password);
  const consent = page.getByRole('checkbox', { name: /setuju|syarat|ketentuan|persetujuan/i }).first();
  await expect(consent).toBeVisible();
  await expect(consent).not.toBeChecked();
  const submit = page.getByRole('button', { name: /daftar|buat akun|register/i }).first();
  if (await submit.isEnabled()) await submit.click();
  await expect(page).toHaveURL(/\/daftar(?:[?#]|$)/);
  expect(await bootstrapUser(page.request)).toBeNull();
  // The backend must independently enforce the same consent, not just disable UI.
  const response = await page.request.post('/api/action', {
    headers: { origin: new URL(page.url()).origin },
    data: { action: 'register', name: 'QA Tanpa Persetujuan', email: uniqueEmail(), password, acceptTerms: false },
  });
  expect(response.status()).toBeGreaterThanOrEqual(400);
  expect(response.status()).toBeLessThan(500);
  expect(await bootstrapUser(page.request)).toBeNull();
});

test('unique user registers, logs out, logs in and cannot access admin', async ({ page }) => {
  const email = uniqueEmail();
  await page.goto('/daftar');
  await page.getByRole('textbox', { name: /nama/i }).first().fill('QA Penerimaan');
  await emailField(page).fill(email);
  const passwordInputs = page.locator('input[type="password"]');
  for (let i = 0; i < await passwordInputs.count(); i++) await passwordInputs.nth(i).fill(password);
  await page.getByRole('checkbox', { name: /setuju|syarat|ketentuan|persetujuan/i }).first().check();
  const registered = actionResponse(page, 'register');
  await page.getByRole('button', { name: /daftar|buat akun|register/i }).first().click();
  const response = await registered;
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).ok).toBe(true);
  // Registration is allowed to establish a session or require explicit login.
  if (!(await bootstrapUser(page.request))) await login(page, email);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect((await bootstrapUser(page.request)).email).toBe(email);
  const sessionCookies = (await page.context().cookies()).filter((cookie) => cookie.httpOnly);
  expect(sessionCookies.length, 'Session must be in an HttpOnly cookie').toBeGreaterThan(0);
  expect(sessionCookies.every((cookie) => cookie.sameSite !== 'None')).toBe(true);
  const logoutControl = page.getByRole('button', { name: /keluar|log\s?out/i })
    .or(page.getByRole('link', { name: /keluar|log\s?out/i })).first();
  // Logout lives inside the account dropdown, not as a permanently visible control.
  if (!(await logoutControl.isVisible())) {
    await page.getByRole('button', { name: /QA Penerimaan/ }).click();
  }
  await expect(logoutControl).toBeVisible();
  const loggedOut = actionResponse(page, 'logout');
  await logoutControl.click();
  expect((await loggedOut).ok()).toBeTruthy();
  await expect.poll(() => bootstrapUser(page.request)).toBeNull();
  await expectAuthGate(page, '/dashboard');
  await login(page, email);
  const adminResponse = await page.request.get('/api/admin');
  expect([401, 403]).toContain(adminResponse.status());
  await expectAuthGate(page, '/admin');
});

for (const route of ['/dashboard', '/admin']) {
  test(`unauthenticated ${route} is gated in browser and API`, async ({ page }) => {
    expect(await bootstrapUser(page.request)).toBeNull();
    await expectAuthGate(page, route);
    const response = await page.request.get(`/api${route}`);
    expect([401, 403]).toContain(response.status());
    expect(response.headers()['content-type']).toContain('application/json');
    const body = await response.json();
    expect(body.error).toBeTruthy();
    for (const key of ['properties', 'users', 'inquiries', 'logs', 'stats']) expect(body).not.toHaveProperty(key);
  });
}

test('public search API applies real category, location, text, price, area and certificate filters', async ({ request }) => {
  const property = await fixtureProperty(request);
  expect(property.status).toBe('published');
  expect(typeof property.price).toBe('number');
  expect(typeof property.landArea).toBe('number');
  const filters: Array<[string, string | number, (item: Property) => boolean]> = [
    ['q', property.title, (item) => item.title.toLowerCase().includes(property.title.toLowerCase())],
    ['category', property.category, (item) => item.category === property.category],
    ['regency', property.regency, (item) => item.regency === property.regency],
    ['minPrice', property.price, (item) => item.price >= property.price],
    ['maxPrice', property.price, (item) => item.price <= property.price],
    ['minArea', property.landArea, (item) => item.landArea >= property.landArea],
    ['maxArea', property.landArea, (item) => item.landArea <= property.landArea],
  ];
  if (property.district) filters.push(['district', property.district, (item) => item.district === property.district]);
  if (property.village) filters.push(['village', property.village, (item) => item.village === property.village]);
  if (property.certificate) filters.push(['certificate', property.certificate, (item) => item.certificate === property.certificate]);
  for (const [key, value, predicate] of filters) {
    await test.step(`${key}=${value}`, async () => {
      const result = await search(request, { [key]: value, limit: 12 });
      expect(result.total).toBeGreaterThan(0);
      expect(result.items.length).toBeGreaterThan(0);
      for (const item of result.items) {
        expect(predicate(item), `${key} filter ignored for ${item.slug}`).toBe(true);
        expect(item.status).toBe('published');
      }
    });
  }
  const exact = await search(request, {
    q: property.title, category: property.category, regency: property.regency,
    minPrice: property.price, maxPrice: property.price, minArea: property.landArea, maxArea: property.landArea,
  });
  expect(exact.items.some((item) => item.id === property.id)).toBe(true);
  const empty = await search(request, { q: `no-such-listing-${randomUUID()}` });
  expect(empty.items).toEqual([]);
  expect(empty.total).toBe(0);
  const beyondMaximum = await search(request, { minPrice: 1e15 });
  expect(beyondMaximum.items).toEqual([]);
  expect(beyondMaximum.total).toBe(0);
  const invalidPrice = await request.get('/api/properties', { params: { minPrice: Number.MAX_SAFE_INTEGER } });
  expect(invalidPrice.status()).toBe(400);
});

test('public search API sorts, paginates and never exposes unpublished statuses', async ({ request }) => {
  for (const [sort, field, direction] of [
    ['price_asc', 'price', 1], ['price_desc', 'price', -1], ['area_desc', 'landArea', -1],
  ] as const) {
    const result = await search(request, { sort, limit: 12 });
    for (let i = 1; i < result.items.length; i++) {
      expect((result.items[i][field] - result.items[i - 1][field]) * direction).toBeGreaterThanOrEqual(0);
    }
  }
  const first = await search(request, { limit: 1, page: 1 });
  expect(first.items.length).toBeLessThanOrEqual(1);
  expect(first.page).toBe(1);
  if (first.total > 1) {
    const second = await search(request, { limit: 1, page: 2 });
    expect(second.page).toBe(2);
    expect(second.total).toBe(first.total);
    expect(second.items).toHaveLength(1);
    expect(second.items[0].id).not.toBe(first.items[0].id);
  }
  for (const status of ['draft', 'pending_review', 'rejected']) {
    const result = await search(request, { status });
    for (const item of result.items) expect(item.status).toBe('published');
  }
});

test('unknown property returns real API and browser 404s', async ({ page, request }) => {
  const slug = `missing-${randomUUID()}`;
  const apiResponse = await request.get(`/api/properties/${slug}`);
  expect(apiResponse.status()).toBe(404);
  expect((await apiResponse.json()).error).toBeTruthy();
  const response = await page.goto(`/properti/${slug}`);
  expect(response?.status()).toBe(404);
  await expect(page.getByText(/tidak ditemukan|tidak tersedia|404|not found/i).first()).toBeVisible();
});

test.describe('390×844 mobile viewport', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const route of ['/', '/properti', '/disclaimer', '/masuk', '/daftar', '/dashboard', '/admin', 'property-detail']) {
    test(`${route} has no horizontal overflow`, async ({ page, request }) => {
      const path = route === 'property-detail' ? `/properti/${(await fixtureProperty(request)).slug}` : route;
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - width;
      }), { message: `${path} overflows the 390px viewport` }).toBeLessThanOrEqual(1);
    });
  }
});
