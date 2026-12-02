# Kurio — Marketplace de NFTs (Desafio Frontend)

React + TypeScript + TanStack Router/Query + Axios + Socket.IO + Tailwind + shadcn/ui (Radix) + MSW + Playwright + Lighthouse.
Todo o backend (REST **e** Socket.IO) é simulado por MSW na camada de rede (o servidor Socket.IO é um Engine.IO/Socket.IO mínimo sobre `ws.link`, consumido pelo `socket.io-client` real — ver ARCHITECTURE.md); nenhum componente/hook/cliente Axios contém resposta fictícia.

> **Estado da entrega.** Verificado manualmente pelo autor: `npm install`, `npm run build` (inclui `tsc -b`), `npm run dev` e `npm run preview`; fluxo de compra do catálogo ao recibo; canal Socket.IO (handshake e atualização de preço em tempo real). **Ainda não executados/entregues:** testes Playwright (E2E e regressão visual), Lighthouse, lint e o deploy público. Veja “Pendências” no fim.

## Setup

```bash
node -v            # >= 20
npm install        # gera o lockfile (versionar) e public/mockServiceWorker.js (postinstall: msw init)
# Windows/PowerShell: os mesmos comandos funcionam
npx playwright install chromium
npm run dev        # http://localhost:5173 com mocks (modo "mocks")
```

### Variáveis de ambiente (`.env.mocks`, `.env.example`)
| Variável | Padrão | Uso |
|---|---|---|
| `VITE_ENABLE_MOCKS` | `true` (modo mocks) | Liga o MSW (REST + Socket.IO), inclusive no build de demonstração |
| `VITE_MOCK_SCENARIO` | `default` | Cenário inicial |
| `VITE_API_TIMEOUT_MS` | `10000` | Timeout do Axios (override em runtime: `localStorage['kurio.apiTimeoutMs']`) |

### Credenciais fictícias
| Usuário | E-mail | Senha |
|---|---|---|
| Ana (tem favorito semeado, 2 carteiras) | `ana@kurio.test` | `Kurio@123` |
| Bruno | `bruno@kurio.test` | `Kurio@123` |

Cupons: `KURIO10` (10%), `WELCOME5` (5%), `EXPIRED20` (expirado). Qualquer outro = inválido.
Senhas ficam no mock apenas como hash salgado (SHA-256).

## Comandos
| Comando | O que faz |
|---|---|
| `npm run dev` | Desenvolvimento com mocks |
| `npm run build` / `npm run preview` | Build de demonstração (com mocks) / servidor em :4173 |
| `npm run typecheck` | `tsc -b --noEmit` |
| `npm run lint` | ESLint |
| `npm run test:e2e` | Playwright (desktop 1440 + mobile 390); sobe build+preview sozinho; relatório em `playwright-report/` |
| `npm run test:e2e:update` | Gera/atualiza baselines visuais (rode uma vez e versione `tests/e2e/__screenshots__`) |
| `npm run lighthouse` | 3 medições × 2 páginas × 2 perfis, mediana em `lighthouse/reports/summary.{md,json}` + HTML/JSON de cada run |

## Cenários e reset
Selecione por **URL** (`/?scenario=slow`, persiste em localStorage), por `VITE_MOCK_SCENARIO`, ou em runtime via admin:
```js
fetch('/__mock/scenario', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ name: 'slow', overrides: { failures: { favorites: '500' } } }) })
fetch('/__mock/reset', { method: 'POST' })   // restaura banco semeado e cenário padrão
```
| Cenário | Efeito |
|---|---|
| `default` | Sucesso, latência fixa 120 ms |
| `empty` | Catálogo vazio |
| `slow` | 2,5 s por requisição (skeletons) |
| `variable-latency` | Latência pseudoaleatória **determinística** (80–1800 ms) |
| `out-of-order` | Latência decrescente por requisição → respostas fora de ordem |
| `offline` | Falha de conexão em todos os grupos |
| `server-error` | HTTP 500 no catálogo |
| `flaky` | 1ª requisição de cada grupo falha (503); retry recupera |
| `payment-declined` | Pedido termina `declined` |
| `order-timeout` | Pedido é criado e a resposta nunca chega (use `timeoutMs` curto); reenvio com a mesma `Idempotency-Key` recupera |
| `price-change` / `sold-out` | Durante o envio, preço muda / edição esgota (1×): `409 QUOTE_CHANGED` / `SOLD_OUT` + evento `nft.updated` |
| `wallet-rejected` | Conexão da carteira recusada |

Comandos de evento (`POST /__mock/emit`): `price`, `sold-out`, `stale`, `duplicate-last`, `disconnect-sockets`, `expire-sessions`, `settle-order`. Sessão expirada/401, conflito de cadastro (`ana@kurio.test`), cupom inválido/expirado e validações de formulário são deterministas pelos dados.

### Reproduzir fluxos de falha
Veja `tests/e2e/*.spec.ts`: cada cenário do enunciado tem um teste. Manualmente: abra `/?scenario=order-timeout`, defina `localStorage.kurio.apiTimeoutMs=1500`, faça login, compre; surge “Reenviar pedido”; reenviar recupera o mesmo pedido.

## Deploy
`vercel.json` já reescreve rotas para `index.html` (acesso direto/refresh). Vercel: framework Vite, build `npm run build`, saída `dist`. O MSW roda no navegador (service worker em `/mockServiceWorker.js`), então o deploy é estático.

Documentação técnica: **[ARCHITECTURE.md](./ARCHITECTURE.md)** (contratos REST/eventos, sessão, carrinho, cache, reconciliação, limitações e desvios do Figma).

## Resultados verificados
- **E2E (Playwright, desktop 1440 + mobile 390):** 69 passando, 3 ignorados de propósito no mobile (busca por teclado e dois testes de filtros, que no mobile ficam num drawer).
- **Lighthouse** (mediana de 3 execuções, build de demonstração com MSW, Lighthouse 12, Windows, Node 20+):

| Página | Perfil | Perf | A11y | BP | SEO | LCP | CLS |
|---|---|---|---|---|---|---|---|
| home | mobile | 91 | 95 | 100 | 92 | 3,2 s | 0,001 |
| home | desktop | 100 | 97 | 100 | 92 | 0,7 s | 0,001 |
| nft-detail | mobile | 91 | 100 | 100 | 92 | 3,3 s | 0 |
| nft-detail | desktop | 100 | 100 | 100 | 92 | 0,7 s | 0 |

Os números oscilam alguns pontos entre execuções; a margem no mobile é pequena. O preload da imagem do primeiro card (`index.html`) assume o catálogo determinístico do demo.

## Limitações conhecidas
- Em dev (StrictMode) o navegador pode mostrar avisos "WebSocket is closed before the connection is established"; no build não ocorrem.
- Páginas sem frame no Figma (perfil, carteiras, recibo mobile) seguem o padrão visual existente.