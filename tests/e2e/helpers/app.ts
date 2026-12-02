import { expect, type Page } from '@playwright/test';

export const ANA = { email: 'ana@kurio.test', password: 'Kurio@123' };
export const BRUNO = { email: 'bruno@kurio.test', password: 'Kurio@123' };

/** Abre a app com um cenário de mocks (cada teste = contexto novo = banco semeado do zero). */
export async function open(page: Page, path = '/', scenario?: string, opts: { timeoutMs?: number } = {}) {
  if (opts.timeoutMs) await page.addInitScript((ms) => localStorage.setItem('kurio.apiTimeoutMs', String(ms)), opts.timeoutMs);
  const sep = path.includes('?') ? '&' : '?';
  await page.goto(scenario ? `${path}${sep}scenario=${scenario}` : path);
  await page.locator('#root > *').first().waitFor();
}

export async function admin(page: Page, kind: string, extra: Record<string, unknown> = {}) {
  await page.locator('#root > *').first().waitFor();
  const res = await page.evaluate(async (b) => (await fetch('/__mock/emit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, { kind, ...extra });
  expect(res).toBe(200);
}
export async function setScenario(page: Page, name?: string, overrides?: unknown) {
  await page.locator('#root > *').first().waitFor();
  await page.evaluate(async (b) => { await fetch('/__mock/scenario', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }, { name, overrides });
}
export const mockOrders = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('kurio.mock.db') ?? '{"orders":[]}').orders as { id: string; status: string }[]));

export async function login(page: Page, user = ANA, redirect?: string) {
  await page.goto(redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login');
  await page.locator('#auth-email').fill(user.email);
  await page.locator('#auth-password').fill(user.password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.waitForFunction(() => !!localStorage.getItem('kurio.session'));
}

export async function addToCart(page: Page, nftId = 'nft-0042') {
  await page.goto(`/nft/${nftId}`);
  await page.getByRole('button', { name: /^comprar/i }).first().click();
  await expect(page).toHaveURL(/\/cart$/);
}

export async function goToCheckoutAndReview(page: Page) {
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click();
  await expect(page).toHaveURL(/\/checkout/);
  await expect(page.locator('#co-profileName')).not.toHaveValue('');
  await page.getByRole('button', { name: /confirmar compra|revisar valores/i }).click();
  await expect(page.getByRole('dialog', { name: 'Revise seu pedido' })).toBeVisible();
}
