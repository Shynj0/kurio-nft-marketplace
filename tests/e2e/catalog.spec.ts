import { test, expect } from '@playwright/test';
import { open } from './helpers/app';

test.describe('1. Catálogo: busca, filtros, ordenação, paginação e histórico', () => {
  test('filtros combinados refletem na URL, reiniciam a página e sobrevivem a refresh/histórico', async ({ page, isMobile }) => {
    test.skip(!!isMobile, 'No mobile os filtros ficam no drawer "Abrir filtros"');
    await open(page);
    await expect(page.getByRole('article')).toHaveCount(9);
    await page.getByRole('button', { name: 'Página 2' }).click();
    await expect(page).toHaveURL(/page=2/);

    await page.getByRole('button', { name: /^Fotografia/ }).click();
    await expect(page).toHaveURL(/category=fotografia/);
    await expect(page).not.toHaveURL(/page=/); // mudança de filtro reinicia a paginação
    await expect(page.getByRole('status').filter({ hasText: 'NFTs encontrados' })).toContainText('NFTs encontrados');

    await page.getByRole('button', { name: /^Polygon/ }).click();
    await expect(page).toHaveURL(/network=polygon/);
    await page.getByLabel('Ordenar por:').selectOption('price-desc');
    await expect(page).toHaveURL(/sort=price-desc/);

    await page.reload();
    await expect(page).toHaveURL(/category=fotografia.*|network=polygon/);
    await expect(page.getByRole('button', { name: /^Fotografia/ })).toHaveAttribute('aria-pressed', 'true');

    await page.goBack();
    await expect(page).not.toHaveURL(/sort=price-desc/);
  });

  test('busca por texto e resultado vazio', async ({ page }) => {
    await open(page, '/?q=Emerald');
    await expect(page.getByRole('article').first()).toContainText('Emerald');
    await open(page, '/?q=zzzzzz-inexistente');
    await expect(page.getByText('Nenhum NFT encontrado')).toBeVisible();
  });

  test('cenário "empty" exibe estado vazio', async ({ page }) => {
    await open(page, '/', 'empty');
    await expect(page.getByText('Nenhum NFT encontrado')).toBeVisible();
  });
});

test.describe('2. Detalhe', () => {
  test('acesso direto e NFT inexistente', async ({ page }) => {
    await open(page, '/nft/nft-0042');
    await expect(page.getByRole('heading', { level: 1, name: /Emerald Ape #042/ })).toBeVisible();
    await open(page, '/nft/nft-9999');
    await expect(page.getByText('NFT não encontrado')).toBeVisible();
    await open(page, '/rota-que-nao-existe');
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
  });

  test('limite de quantidade na edição 1/1', async ({ page }) => {
    await open(page, '/nft/nft-0314');
    await page.getByText('1/1', { exact: true }).click();
    await expect(page.getByRole('button', { name: /Aumentar quantidade/ }).first()).toBeDisabled();
  });
});

test.describe('12. Skeletons, falhas e recuperação', () => {
  test('skeleton durante carregamento lento', async ({ page }) => {
    await open(page, '/', 'slow');
    await expect(page.locator('.skeleton:visible').first()).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(9, { timeout: 15_000 });
  });

  test('falha 500, feedback e nova tentativa', async ({ page }) => {
    await open(page, '/', 'server-error');
    await expect(page.getByText('Não foi possível carregar o catálogo')).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => fetch('/__mock/scenario', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'default' }) }));
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByRole('article')).toHaveCount(9);
  });

  test('sem conexão (offline)', async ({ page }) => {
    await open(page, '/', 'offline');
    await expect(page.getByText('Sem conexão com o servidor')).toBeVisible({ timeout: 15_000 });
  });

  test('respostas fora de ordem não sobrescrevem a consulta mais recente', async ({ page, isMobile }) => {
    test.skip(!!isMobile, 'No mobile os filtros ficam no drawer "Abrir filtros"');
    await open(page, '/', 'out-of-order');
    await expect(page.getByRole('article')).toHaveCount(9, { timeout: 15_000 });
    await page.getByRole('button', { name: /^Música/ }).click();
    await page.getByRole('button', { name: /^Ethereum/ }).click();
    await expect(page).toHaveURL(/category=musica/);
    await expect(page).toHaveURL(/network=ethereum/);
    await expect(page.getByRole('button', { name: /^Música/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('status').filter({ hasText: 'NFTs encontrados' })).not.toContainText('Carregando', { timeout: 15_000 });
  });
});
