import { test, expect } from '@playwright/test';
import { ANA, BRUNO, admin, login, open } from './helpers/app';

test.describe('3. Cadastro, login, expiração, logout e troca de usuário', () => {
  test('cadastro com conflito de e-mail e sucesso', async ({ page }) => {
    await open(page, '/signup');
    await page.locator('#auth-username').fill('novo_user');
    await page.locator('#auth-email').fill(ANA.email);
    await page.locator('#auth-password').fill('Senha123');
    await page.locator('#auth-confirmPassword').fill('Senha123');
    await page.getByRole('button', { name: /^Criar (conta|perfil)$/ }).click();
    await expect(page.getByText('Este e-mail já está cadastrado.')).toBeVisible();
    await page.locator('#auth-email').fill('novo@kurio.test');
    await page.getByRole('button', { name: /^Criar (conta|perfil)$/ }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('validação do login e credenciais inválidas', async ({ page }) => {
    await open(page, '/login');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.locator('#auth-email')).toHaveAttribute('aria-invalid', 'true');
    await page.locator('#auth-email').fill(ANA.email);
    await page.locator('#auth-password').fill('errada123');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'E-mail ou senha incorretos' })).toBeVisible();
  });

  test('rota privada redireciona ao login e retorna ao fluxo anterior', async ({ page }) => {
    await open(page, '/profile');
    await expect(page).toHaveURL(/\/login\?redirect=/);
    await page.locator('#auth-email').fill(ANA.email);
    await page.locator('#auth-password').fill(ANA.password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test('sessão expirada durante a navegação', async ({ page }) => {
    await open(page);
    await login(page);
    await page.goto('/profile');
    await admin(page, 'expire-sessions');
    await page.reload();
    await expect(page).toHaveURL(/\/login/);
  });

  test('logout limpa dados e troca de usuário não vaza favoritos', async ({ page }) => {
    await open(page);
    await login(page, ANA);
    await page.goto('/?fav=true');
    await expect(page.getByRole('article')).toHaveCount(1); // ana tem 1 favorito semeado
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Sair' }).last().click();
    await page.waitForFunction(() => !localStorage.getItem('kurio.session'));
    await login(page, BRUNO);
    await page.goto('/?fav=true');
    await expect(page.getByText('Nenhum NFT encontrado')).toBeVisible();
  });
});

test.describe('4. Favoritos com falha de mutation (rollback)', () => {
  test('atualização otimista reverte quando a API falha', async ({ page }) => {
    await open(page);
    await login(page);
    await page.goto('/nft/nft-0042');
    const fav = page.getByRole('button', { name: /Favoritar|Remover dos favoritos/ }).first();
    await expect(fav).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => fetch('/__mock/scenario', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ overrides: { failures: { favorites: '500' } } }) }));
    await fav.click();
    await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível favoritar' })).toBeVisible();
    await expect(fav).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(() => fetch('/__mock/scenario', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ overrides: { failures: {} } }) }));
    await fav.click();
    await expect(fav).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Adicionado aos favoritos.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: /Favoritar|Remover dos favoritos/ }).first()).toHaveAttribute('aria-pressed', 'true');
  });
});
