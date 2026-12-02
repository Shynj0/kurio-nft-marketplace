# Arquitetura

## Camadas
```
UI (pages/components, shadcn/ui+Tailwind)
 └─ queries/*  (TanStack Query: chaves, hooks, mutations, otimismo)
     └─ api/endpoints.ts  (REST tipado) → api/client.ts (Axios + interceptors + ApiError)
realtime/socket.ts (socket.io-client) ──► invalida/atualiza o cache do Query
─────────────────────────── rede ───────────────────────────
mocks/ (MSW): handlers REST + servidor Socket.IO (Engine.IO v4/Socket.IO v5 mínimo sobre ws.link) + db + cenários
```
Roteamento: TanStack Router (code-based). Estado do catálogo vive em **search params** validados (`lib/search.ts`). Rotas privadas (`/checkout`, `/orders/$id`, `/profile*`) usam `beforeLoad` e redirecionam a `/login?redirect=…`.

## Contratos REST (`/api`)
| Recurso | Endpoints |
|---|---|
| Sessão | `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/session` |
| NFTs | `GET /nfts?q&category&network&min&max&tab&sort&page&pageSize&fav` → `{items,page,pageSize,total,totalPages,facets,priceBounds}`; `GET /nfts/:id` |
| Favoritos | `GET /favorites`, `PUT|DELETE /favorites/:nftId` (auth) |
| Carrinho | `GET /cart`, `POST /cart/items`, `PATCH|DELETE /cart/items/:id`, `PUT|DELETE /cart/coupon`, `POST /cart/ack`, `POST /cart/merge` — também para visitante via `X-Cart-Id` |
| Cotação | embutida no `Cart.quote` `{subtotal,discount,networkFee,total,version}`; `version` é hash do conteúdo |
| Pedidos | `POST /orders` (`Idempotency-Key` obrigatório), `GET /orders/:id` |
| Perfil | `GET|PATCH /profile` (inclui `avatarUrl` data-URL), `POST /profile/password` |
| Carteiras | `GET|POST /wallets`, `PATCH /wallets/:id`, `POST /wallets/:id/connect|disconnect` (simulação) |

Erros: `{code,message,fieldErrors?,details?}` — `VALIDATION_ERROR 422`, `SESSION_INVALID|SESSION_EXPIRED 401`, `FORBIDDEN 403`, `NOT_FOUND 404`, `EMAIL_TAKEN|USERNAME_TAKEN|SOLD_OUT|QUOTE_CHANGED|IDEMPOTENCY_CONFLICT 409`, `COUPON_INVALID|COUPON_EXPIRED 422`, `RATE_LIMITED 429`, `TRANSIENT 5xx`; no cliente também `NETWORK`/`TIMEOUT` (status 0).

**ETH**: strings decimais; aritmética em BigInt (wei, 18 casas) em `lib/eth.ts` (cliente) e reutilizada pelo mock. Quantidades são inteiros.

**Pedidos/idempotência**: mesma chave + mesmo corpo ⇒ mesmo pedido (200); chave igual com corpo diferente ⇒ `409 IDEMPOTENCY_CONFLICT`. O cliente persiste a tentativa (`lib/attempt.ts`) e a reutiliza em timeout/rede/5xx e após refresh; descarta em 4xx definitivo e em estados terminais. Estados: `pending → confirmed | declined` (terminais). O recibo é o **snapshot** gravado na criação. Ao confirmar, o servidor baixa a disponibilidade e remove do carrinho **só** itens/quantidades comprados.

## Eventos Socket.IO
Envelope: `{id, type, resource:{type,id}, version, occurredAt, scope:{userId|null}, data}`.
- `nft.updated` (público): `data = {price, previousPrice, editions}`.
- `order.updated` (somente ao dono): `data = {order}`.
Cliente (`realtime/socket.ts`): dedup por `id`; descarta `version <= aplicada` por recurso e também compara com a versão no cache; ignora `scope.userId` de outra sessão; ao receber `nft.updated` atualiza detalhe/listas e **invalida o carrinho** (a cotação continua sendo da API); `order.updated` atualiza o cache do pedido. Conexão é recriada (e listeners removidos) a cada troca de `userId`. Após reconexão: `invalidateQueries` de catálogo, carrinho e pedidos (reconciliação REST). Inscrição do usuário: `session.subscribe {token}`.

**Transporte nos mocks e limitações**: o cliente é o `socket.io-client` real (`transports:['websocket']`, sem long-polling). O servidor é simulado na camada de rede pelo MSW (`ws.link('*')`, filtrando o caminho `/socket.io`) e implementa o mínimo do protocolo Engine.IO v4 / Socket.IO v5: `0{sid,…}` (open), `2`/`3` (ping/pong), `40` (connect no namespace padrão) e `42[evento,dados]` (eventos). Os eventos `nft.updated` e `order.updated` trafegam por esse canal até o cliente; a UI nunca recebe dados por setters ou chamadas diretas ao cache.

Decisão: o pacote `@mswjs/socket.io-binding@0.1.1` foi testado primeiro, mas não respondeu ao handshake com `msw@2.15.0` neste ambiente (a conexão abria e caía com código 1006), por isso foi substituído pela implementação própria acima. Um padrão de URL por regex em `ws.link` também não casou no build; `ws.link('*')` com filtro por caminho funcionou.

Limitações: apenas transporte websocket, namespace padrão, sem salas, acks nem payloads binários; o "servidor" vive na aba do navegador (sem broadcast entre abas); a autenticação é por evento (`session.subscribe {token}`) em vez de `auth` no handshake; o `ws.link('*')` intercepta todos os WebSockets da página (os que não são `/socket.io` são ignorados pelo handler).

## Sessão
Token opaco (TTL 60 min no mock) em `localStorage['kurio.session']`; `GET /auth/session` e qualquer 401 `SESSION_*` disparam `sessionStore.expire()`. O `RootLayout` avisa (aria-live) e, em rota privada, redireciona ao login com `redirect` (retomada). Rascunho do checkout fica em `sessionStorage`; a tentativa de pedido em `localStorage` e é filtrada por `userId`. Logout/troca de usuário: `queryClient.clear()`, `socket.disconnect()` + novo socket, remoção do rascunho. Chaves de cache privadas incluem `userId|guest`.

## Carrinho
Fonte da verdade: servidor (mock). Visitante: `X-Cart-Id` (uuid em localStorage). No login: `POST /cart/merge` (soma limitada à disponibilidade). `priceChangedFrom` sinaliza mudança desde a última ação do usuário; “Entendi” chama `/cart/ack`. No checkout, o usuário **revisa** uma `quote.version`; se ela mudar (evento ou 409), a confirmação fica bloqueada até nova revisão.

## Cache e retries
`staleTime` 30 s (catálogo), 10 s (carrinho), pedidos pendentes com `refetchInterval` 3 s (fallback do socket) e `staleTime: Infinity` quando terminais; `gcTime` 5 min; `placeholderData: keepPreviousData` na listagem (atualização em segundo plano sem layout shift); sinal de abort do Query repassado ao Axios (descarta respostas obsoletas). Retries: 2× com backoff exponencial **somente** para falhas transitórias em queries; mutations sem retry automático. **Atualização otimista**: favoritos (com rollback e invalidação).

## UI e acessibilidade
Radix Dialog (foco aprisionado/restaurado), `Field` associa label/dica/erro (`aria-describedby`, `aria-invalid`), região `aria-live` para mutations/eventos, skip link, foco visível, skeletons com shimmer (desligado com `prefers-reduced-motion`) com dimensões do conteúdo.

## Desvios do Figma / decisões
- Fonte Roboto Mono via `@fontsource` (local, sem CDN). Imagens: os 4 retratos exportados do PDF, convertidos para WebP 160/480/960.
- Contagens da sidebar (33/12/65/… e 119/78/86) são reproduzidas: o fixture tem 239 NFTs e 44 deles listados em duas redes.
- “Arte digital” não vem pré-selecionada (no Figma aparece laranja): selecionar por padrão filtraria o catálogo.
- Login/cadastro no desktop abrem sobre página em branco (não sobre o catálogo).
- Cards usam recorte 244×262 (no Figma cada imagem tem enquadramento diferente).
- Itens fora de escopo (Criadores, Aprenda, artigos, login social, recuperação de senha, newsletter, scan) mostram aviso “não faz parte desta demonstração”, sem simular sucesso.
- Detalhe de “Avaliações” é placeholder; “Etherscan” é link simulado.
- Medidas foram extraídas do PDF (posições/tamanhos de fonte), mas não houve comparação pixel a pixel.