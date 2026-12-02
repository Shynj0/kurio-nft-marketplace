import { test, expect } from '@playwright/test';
import { login, open } from './helpers/app';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test.describe('8. Perfil, avatar, senha e carteiras', () => {
  test('edita perfil com erros de validação e conflito, avatar e senha', async ({ page }) => {
    await open(page);
    await login(page);
    await page.goto('/profile');
    await page.locator('#pf-username').fill('bruno_art'); // conflito com outro usuário
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.getByText('Este nome de usuário já está em uso.')).toBeVisible();
    await page.locator('#pf-username').fill('ana_nova');
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.getByText('Perfil atualizado.')).toBeVisible();
    await page.reload();
    await expect(page.locator('#pf-username')).toHaveValue('ana_nova');

    await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByAltText('Seu avatar')).toBeVisible();

    await page.locator('#pw-current').fill('errada');
    await page.locator('#pw-new').fill('Nova12345');
    await page.locator('#pw-confirm').fill('Nova12345');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByText('Senha atual incorreta.')).toBeVisible();
    await page.locator('#pw-current').fill('Kurio@123');
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByText('Senha alterada com sucesso.')).toBeVisible();
  });

  test('carteiras: validação e edição da principal', async ({ page }) => {
    await open(page);
    await login(page);
    await page.goto('/profile/wallets');
    await page.locator('#wl-primary-address').fill('0x123');
    await page.getByRole('button', { name: 'Salvar carteira' }).first().click();
    await expect(page.getByText(/Endereço 0x inválido/)).toBeVisible();
    await page.locator('#wl-primary-address').fill('0xA91F3c7B2d9e4a5B6C8d0E1f2A3b4C5d6E7fE82C');
    await page.locator('#wl-primary-alias').fill('Principal 2');
    await page.getByRole('button', { name: 'Salvar carteira' }).first().click();
    await expect(page.getByText('Carteira principal salva.')).toBeVisible();
    await page.reload();
    await expect(page.locator('#wl-primary-alias')).toHaveValue('Principal 2');
  });
});

test.describe('11. Teclado, foco de diálogos e formulários', () => {
  test('skip link, foco aprisionado e restaurado no diálogo de busca', async ({ page, isMobile }) => {
    test.skip(!!isMobile, 'Header de busca é desktop');
    await open(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
    const trigger = page.getByRole('button', { name: 'Buscar NFTs' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Buscar NFTs' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('#global-search')).toBeFocused();
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true); // foco não escapa
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test('erros de formulário associados aos campos', async ({ page }) => {
    await open(page, '/signup');
    await page.getByRole('button', { name: /^Criar (conta|perfil)$/ }).click();
    const email = page.locator('#auth-email');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    const describedBy = await email.getAttribute('aria-describedby');
    await expect(page.locator(`#${describedBy}`)).toContainText('e-mail válido');
  });

  test('catálogo operável só por teclado', async ({ page }) => {
    await open(page);
    const first = page.getByRole('article').first().getByRole('link', { name: /Ver detalhes/ });
    await first.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/nft\//);
  });
});
