import { test, expect } from '@playwright/test';
import { addToCart, login, open } from './helpers/app';

/**
 * Regressão visual. Baselines NÃO estão versionadas neste pacote porque foram geradas sem
 * acesso a um navegador: rode `npm run test:e2e:update` uma vez e versione `tests/e2e/__screenshots__`.
 * Dados estáveis: cenário "default" (fixtures determinísticos, latência fixa), animações desabilitadas.
 */
const opts = { fullPage: true, mask: [] as never[] };

test('início', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('article')).toHaveCount(9);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('home.png', opts);
});
test('detalhe', async ({ page }) => {
  await open(page, '/nft/nft-0042');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot('detail.png', opts);
});
test('carrinho', async ({ page }) => {
  await open(page);
  await addToCart(page);
  await expect(page.getByTestId('cart-total')).toBeVisible();
  await expect(page).toHaveScreenshot('cart.png', opts);
});
test('pagamento', async ({ page }) => {
  await open(page);
  await login(page);
  await addToCart(page);
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click();
  await expect(page.locator('#co-profileName')).not.toHaveValue('');
  await expect(page).toHaveScreenshot('checkout.png', opts);
});
