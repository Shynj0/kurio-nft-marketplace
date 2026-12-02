import { test, expect } from '@playwright/test';
import { ANA, addToCart, admin, goToCheckoutAndReview, login, mockOrders, open, setScenario } from './helpers/app';

test.describe('5. Carrinho', () => {
  test('quantidades, remoção, cupom e persistência após refresh/login', async ({ page }) => {
    await open(page);
    await addToCart(page, 'nft-0042');
    await expect(page.getByTestId('cart-total')).toHaveText('1.206 ETH'); // 1.19 + taxa 0.016 (aritmética decimal exata)

    await page.getByRole('button', { name: /Aumentar quantidade de Emerald/ }).click();
    await expect(page.getByTestId('cart-total')).toHaveText('2.396 ETH');

    await page.getByLabel('Código promocional').fill('XXXX');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText('Código promocional inválido.')).toBeVisible();
    await page.getByLabel('Código promocional').fill('EXPIRED20');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText('Este cupom expirou.')).toBeVisible();
    await page.getByLabel('Código promocional').fill('KURIO10');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText('Cupom aplicado.')).toBeVisible();
    await expect(page.getByTestId('cart-total')).toHaveText('2.158 ETH'); // 2.38 - 0.238 + 0.016

    await page.reload();
    await expect(page.getByTestId('cart-total')).toHaveText('2.158 ETH');

    await login(page, ANA, '/cart'); // itens do visitante preservados ao autenticar
    await expect(page.getByRole('link', { name: 'Emerald Ape #042' })).toBeVisible();

    await page.getByRole('button', { name: /Remover Emerald Ape/ }).click();
    await expect(page.getByText('Seu carrinho está vazio')).toBeVisible();
  });
});

test.describe('6. Compra completa', () => {
  test('do catálogo ao recibo confirmado', async ({ page }) => {
    await open(page);
    await login(page);
    await page.goto('/');
    await page.getByRole('article').first().getByRole('link', { name: /Ver detalhes/ }).click();
    await page.getByRole('button', { name: /^comprar/i }).first().click();
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('dialog')).toContainText('ETH');
    expect((await mockOrders(page)).filter((o) => o.status === 'confirmed')).toHaveLength(1);
    await page.goto('/cart');
    await expect(page.getByText('Seu carrinho está vazio')).toBeVisible(); // itens comprados removidos
  });

  test('validação dos campos antes da revisão', async ({ page }) => {
    await open(page);
    await login(page);
    await addToCart(page);
    await page.getByRole('button', { name: 'Conectar e finalizar' }).click();

    const displayNameInput = page.getByLabel(/Nome de exibição/);
    // Aguarda o preenchimento assíncrono do perfil antes de limpar o campo
    await expect(displayNameInput).not.toHaveValue('');
    await displayNameInput.fill('');

    await page.getByRole('button', { name: 'Confirmar compra' }).click();
    await expect(displayNameInput).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('dialog', { name: 'Revise seu pedido' })).toHaveCount(0);
  });
});

test.describe('7. Falha de pagamento, clique repetido e timeout', () => {
  test('pagamento recusado preserva itens', async ({ page }) => {
    await open(page, '/', 'payment-declined');
    await login(page);
    await addToCart(page);
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'recusado' }).first()).toBeVisible({ timeout: 15_000 });
    await page.goto('/cart');
    await expect(page.getByRole('link', { name: 'Emerald Ape #042' })).toBeVisible();
  });

  test('clique repetido não duplica o pedido', async ({ page }) => {
    await open(page);
    await login(page);
    await addToCart(page);
    await goToCheckoutAndReview(page);
    const send = page.getByRole('button', { name: 'Confirmar e enviar' });
    await send.dblclick();
    await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toBeVisible({ timeout: 15_000 });
    expect(await mockOrders(page)).toHaveLength(1);
  });

  test('timeout após criação recupera o MESMO pedido via Idempotency-Key', async ({ page }) => {
    await open(page, '/', 'order-timeout', { timeoutMs: 1500 });
    await login(page);
    await setScenario(page, 'order-timeout', { order: { confirmDelayMs: 8000 } });
    await addToCart(page);
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText(/Não recebemos a confirmação/)).toBeVisible({ timeout: 10_000 });
    expect(await mockOrders(page)).toHaveLength(1); // o pedido já existia no servidor
    await page.getByRole('button', { name: 'Reenviar pedido' }).click(); // reenvio manual com a MESMA chave
    await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toBeVisible({ timeout: 20_000 });
    expect(await mockOrders(page)).toHaveLength(1); // nenhuma compra duplicada
  });

  test('conexão de carteira recusada', async ({ page }) => {
    await open(page, '/', 'wallet-rejected');
    await login(page);
    await addToCart(page);
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText(/recusou a conexão/)).toBeVisible();
    expect(await mockOrders(page)).toHaveLength(0);
  });
});

test.describe('9. Tempo real durante o checkout', () => {
  test('preço alterado via Socket.IO atualiza o carrinho e bloqueia confirmação desatualizada', async ({ page }) => {
    await open(page);
    await login(page);
    await addToCart(page);
    await expect(page.getByTestId('cart-total')).toHaveText('1.206 ETH');
    await admin(page, 'price', { nftId: 'nft-0042', price: '1.50' });
    await expect(page.getByTestId('cart-total')).toHaveText('1.516 ETH');
    await expect(page.getByRole('alert').filter({ hasText: 'mudaram' })).toBeVisible();

    await page.getByRole('button', { name: 'Entendi' }).click();
    await goToCheckoutAndReview(page);
    await admin(page, 'price', { nftId: 'nft-0042', price: '1.70' });
    await expect(page.getByRole('button', { name: 'Confirmar e enviar' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Revisar novos valores' })).toBeVisible();
    await page.getByRole('button', { name: 'Revisar novos valores' }).click();
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toBeVisible({ timeout: 15_000 });
  });

  test('mudança no envio (409 QUOTE_CHANGED) exige nova confirmação', async ({ page }) => {
    await open(page, '/', 'price-change');
    await login(page);
    await addToCart(page);
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText(/valores do pedido mudaram/)).toBeVisible();
    expect(await mockOrders(page)).toHaveLength(0);
  });

  test('edição esgotada durante a compra (409 SOLD_OUT)', async ({ page }) => {
    await open(page, '/', 'sold-out');
    await login(page);
    await addToCart(page);
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText(/ficou indisponível/)).toBeVisible();
  });
});

test.describe('10. Eventos duplicados/antigos, desconexão e retomada', () => {
  test('duplicatas e eventos antigos não regridem o estado', async ({ page }) => {
    await open(page);
    await addToCart(page);
    await admin(page, 'price', { nftId: 'nft-0042', price: '1.50' });
    await expect(page.getByTestId('cart-total')).toHaveText('1.516 ETH');
    await admin(page, 'duplicate-last');
    await admin(page, 'stale', { nftId: 'nft-0042' });
    await page.waitForTimeout(500);
    await expect(page.getByTestId('cart-total')).toHaveText('1.516 ETH');
  });

  test('pedido pendente sobrevive a reload e desconexão sem criar outra compra', async ({ page }) => {
    await open(page);
    await login(page);
    await addToCart(page);
    await setScenario(page, 'default', { order: { confirmDelayMs: 4000 } });
    await goToCheckoutAndReview(page);
    await page.getByRole('button', { name: 'Confirmar e enviar' }).click();
    await expect(page.getByText('Pedido pendente')).toBeVisible();
    await admin(page, 'disconnect-sockets');
    await page.reload();
    await expect(page.getByText('Pedido pendente')).toBeVisible();
    await expect(page.getByText('Seus NFTs agora estão na sua carteira')).toBeVisible({ timeout: 20_000 });
    expect(await mockOrders(page)).toHaveLength(1);
  });
});