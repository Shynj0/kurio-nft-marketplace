import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { api } from '@/api/endpoints';
import { isApiError } from '@/api/client';
import { useSession } from '@/auth/session';
import { useCart } from '@/queries/cart';
import { useCreateOrder, useOrder } from '@/queries/orders';
import { useProfile, useWallets } from '@/queries/account';
import { keys } from '@/queries/keys';
import type { Cart, CreateOrderBody, Wallet, WalletProvider } from '@/api/types';
import { orderAttempt } from '@/lib/attempt';
import { session as tabStore } from '@/lib/utils';
import { useRealtimeStatus } from '@/realtime/socket';
import { Breadcrumb } from '@/components/layout/Breadcrumb';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { NftImage } from '@/components/nft/NftImage';
import { SummaryRows } from '@/components/CartLines';
import { EmptyState } from './Home';
import { usePageTitle } from '@/hooks/usePageTitle';
import { announce } from '@/hooks/announce';
import { cn } from '@/lib/cn';

const PROVIDERS: { id: WalletProvider; label: string; letter: string }[] = [
  { id: 'walletconnect', label: 'WalletConnect', letter: 'W' }, { id: 'metamask', label: 'MetaMask', letter: 'M' }, { id: 'coinbase', label: 'Coinbase Wallet', letter: 'C' },
];
const NETWORK_LABEL = { ethereum: 'Ethereum', polygon: 'Polygon', solana: 'Solana' } as const;
interface Form { displayName: string; username: string; profileName: string; referralCode: string; email: string; ens: string; extra: string; note: string }
const EMPTY: Form = { displayName: '', username: '', profileName: '', referralCode: '', email: '', ens: '', extra: '', note: '' };
const ensLabel = (full: string) => full.replace(/\.eth$/, '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validate(f: Form, wallet?: Wallet): Record<string, string> {
  const e: Record<string, string> = {};
  (['displayName', 'username', 'profileName', 'referralCode'] as const).forEach((k) => { if (!f[k].trim()) e[k] = 'Campo obrigatório.'; });
  if (!EMAIL.test(f.email)) e.email = f.email ? 'Informe um e-mail válido.' : 'Campo obrigatório.';
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(f.ens)) e.ens = 'Informe um nome ENS válido.';
  if (!wallet) e.wallet = 'Cadastre uma carteira para continuar.';
  return e;
}

export function CheckoutPage() {
  usePageTitle('Pagamento — Kurio');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { userId } = useSession();
  const cartQ = useCart();
  const walletsQ = useWallets();
  const profileQ = useProfile();
  const create = useCreateOrder();
  const realtime = useRealtimeStatus();
  const cart = cartQ.data;

  const [form, setForm] = useState<Form>(() => ({ ...EMPTY, ...(tabStore.read<Form>('kurio.checkoutDraft') ?? {}) }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [useOther, setUseOther] = useState(false);
  const [provider, setProvider] = useState<WalletProvider | null>(null);
  const [reviewed, setReviewed] = useState<string | null>(null); // versão da cotação que o usuário revisou
  const [reviewOpen, setReviewOpen] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [connected, setConnected] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(() => orderAttempt.get(userId)?.orderId ?? null);
  const resumed = useRef(false);

  const wallets = walletsQ.data ?? [];
  const wallet = wallets.find((w) => w.kind === (useOther ? 'secondary' : 'primary'));

  // Rascunho do formulário sobrevive à expiração de sessão (retomada do contexto).
  useEffect(() => { tabStore.write('kurio.checkoutDraft', form); }, [form]);
  // Pré-preenchimento a partir do perfil e da carteira selecionada.
  useEffect(() => {
    if (!profileQ.data) return;
    setForm((f) => ({ ...f, displayName: f.displayName || profileQ.data.displayName, username: f.username || profileQ.data.username, email: f.email || profileQ.data.email }));
  }, [profileQ.data]);
  useEffect(() => {
    if (!wallet) return;
    setProvider(wallet.provider);
    setForm((f) => ({ ...f, profileName: wallet.profileName, referralCode: wallet.referralCode, ens: ensLabel(wallet.ens), email: f.email || wallet.email }));
    setConnected(false);
  }, [wallet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pedido acompanhado (pendente/terminal). Socket.IO atualiza o cache; a consulta periódica é o fallback.
  const order = useOrder(orderId);

  useEffect(() => {
    return qc.getQueryCache().subscribe(() => {
      const a = orderAttempt.get(userId);
      if (a?.orderId) setOrderId((cur) => cur ?? a.orderId);
    });
  }, [qc, userId]);

  useEffect(() => {
    const o = order.data;
    if (!o) return;
    if (o.status === 'confirmed') {
      orderAttempt.clear();
      void navigate({ to: '/orders/$orderId', params: { orderId: o.id }, replace: true });
    }
    if (o.status === 'declined') {
      orderAttempt.clear();
      setOrderId(null);
      setBanner({ tone: 'error', text: o.failureReason ?? 'Pagamento recusado.' });
      void qc.invalidateQueries({ queryKey: keys.cart() });
    }
  }, [order.data, navigate, qc]);

  const pending = order.data?.status === 'pending' || (!!orderId && !order.data && order.isPending);

  const connect = useMutation({
    mutationFn: ({ id, p }: { id: string; p: WalletProvider }) => api.connectWallet(id, p),
    onSuccess: () => setConnected(true),
  });
  const disconnect = useMutation({ mutationFn: (id: string) => api.disconnectWallet(id), onSuccess: () => { setConnected(false); announce('Carteira desconectada.', 'info'); } });

  const stale = !!cart && reviewed !== null && reviewed !== cart.quote.version;
  const body = useMemo<CreateOrderBody | null>(() => {
    if (!cart || !wallet || !provider) return null;
    return {
      quoteVersion: cart.quote.version, walletId: wallet.id, provider, network: wallet.network,
      collector: { displayName: form.displayName.trim(), username: form.username.trim(), email: form.email.trim(), profileName: form.profileName.trim(), referralCode: form.referralCode.trim(), ens: `${form.ens}.eth`, note: [form.extra.trim() && `Carteira secundária: ${form.extra.trim()}`, form.note.trim()].filter(Boolean).join('\n') },
    };
  }, [cart, wallet, provider, form]);

  const handleError = (err: unknown) => {
    if (!isApiError(err)) return setBanner({ tone: 'error', text: 'Erro inesperado ao enviar o pedido.' });
    if (err.code === 'QUOTE_CHANGED' || err.code === 'SOLD_OUT') {
      if (err.details) qc.setQueryData<Cart>(keys.cart(), err.details as Cart);
      setReviewed(null);
      setReviewOpen(false);
      return setBanner({ tone: 'info', text: err.code === 'SOLD_OUT' ? 'Um item ficou indisponível. Revise o carrinho antes de continuar.' : 'Os valores do pedido mudaram. Revise o resumo e confirme novamente.' });
    }
    if (err.code === 'VALIDATION_ERROR' && err.fieldErrors) { setErrors(err.fieldErrors); setReviewOpen(false); return setBanner({ tone: 'error', text: err.message }); }
    if (err.code === 'WALLET_REJECTED') return setBanner({ tone: 'error', text: 'A carteira recusou a conexão. Tente novamente ou escolha outra carteira.' });
    if (err.code === 'IDEMPOTENCY_CONFLICT') return setBanner({ tone: 'info', text: err.message });
    if (err.transient) return setBanner({ tone: 'info', text: 'Não recebemos a confirmação do servidor. Seu pedido pode ter sido criado: reenvie com segurança, sem cobrança duplicada.' });
    setBanner({ tone: 'error', text: err.message });
  };

  const submit = async () => {
    if (!body || !wallet || !provider || stale) return;
    setBanner(null);
    try {
      if (!connected) await connect.mutateAsync({ id: wallet.id, p: provider });
      const o = await create.mutateAsync(body);
      setReviewOpen(false);
      setOrderId(o.id);
      if (o.status === 'confirmed') void navigate({ to: '/orders/$orderId', params: { orderId: o.id }, replace: true });
    } catch (err) {
      setReviewOpen(false); // o banner de erro/reenvio precisa ficar visível e acessível
      handleError(err);
    }
  };

  // Retoma tentativa com desfecho desconhecido SOMENTE ao montar a página (refresh/reabertura).
  // Durante a sessão, o reenvio é manual (botão "Reenviar pedido"), com a MESMA Idempotency-Key.
  useEffect(() => {
    if (resumed.current || !userId) return;
    resumed.current = true;
    const a = orderAttempt.get(userId);
    if (a && !a.orderId) {
      create.mutateAsync(a.body).then((o) => setOrderId(o.id)).catch(handleError);
    }
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const openReview = () => {
    const e = validate(form, wallet);
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      document.getElementById(`co-${first}`)?.focus();
      return;
    }
    setReviewed(cart?.quote.version ?? null);
    setReviewOpen(true);
  };

  const set = (k: keyof Form) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: ev.target.value }));
  const busy = create.isPending || connect.isPending;
  const unavailable = cart?.items.some((i) => i.soldOut) ?? false;

  if (cart && cart.items.length === 0 && !pending && !orderId && !orderAttempt.get(userId)) {
    return <div className="container-kurio mt-8"><EmptyState title="Seu carrinho está vazio" action={<Button asChild><Link to="/" search={{}}>Explorar NFTs</Link></Button>} /></div>;
  }

  return (
    <div className="container-kurio mt-5 md:mt-[28px]">
      <div className="mb-4 flex items-center gap-4 md:hidden">
        <Button variant="surface" size="icon" className="rounded-full" aria-label="Voltar" onClick={() => window.history.back()}><ChevronLeft className="h-5 w-5" aria-hidden /></Button>
        <h1 className="flex-1 pr-10 text-center text-[22px] font-bold">Pagamento com carteira</h1>
      </div>
      <Breadcrumb trail={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/' }, { label: 'Pagamento' }]} />

      {realtime === 'reconnecting' && <p role="status" className="mt-3 rounded-md bg-surface p-2 text-[13px] text-accent-text">Reconectando ao servidor em tempo real…</p>}
      {banner && <div role={banner.tone === 'error' ? 'alert' : 'status'} className={cn('mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-[14px]', banner.tone === 'error' ? 'border-danger' : 'border-accent')}>
        <p>{banner.text}</p>
        {body && banner.text.startsWith('Não recebemos') && <Button size="sm" onClick={submit} disabled={busy}>Reenviar pedido</Button>}
      </div>}
      {pending && (
        <div role="status" className="mt-4 rounded-md border border-accent bg-surface p-4 text-[15px]">
          <p className="font-bold">Pedido pendente</p>
          <p className="text-sand">Aguardando a confirmação na rede. Você pode recarregar a página: seu pedido será retomado sem criar outra compra.</p>
        </div>
      )}

      <div className="mt-4 grid gap-10 lg:grid-cols-[1fr_405px] lg:gap-[30px]">
        <form noValidate aria-label="Perfil do colecionador" onSubmit={(e) => { e.preventDefault(); openReview(); }}>
          <h2 className="text-[18px] font-bold max-md:hidden">Perfil do colecionador</h2>
          <div className="mt-3 grid gap-x-6 gap-y-4 md:grid-cols-2">
            <Field id="co-displayName" label="Nome de exibição" required error={errors.displayName}>{(a) => <Input {...a} value={form.displayName} onChange={set('displayName')} autoComplete="name" />}</Field>
            <Field id="co-username" label="Nome de usuário" required error={errors.username}>{(a) => <Input {...a} value={form.username} onChange={set('username')} autoComplete="username" />}</Field>
            <Field id="co-network" label="Rede" required error={errors.network}>{(a) => <Select {...a} value={wallet?.network ?? ''} disabled><option value="">Selecione uma rede</option>{wallet && <option value={wallet.network}>{NETWORK_LABEL[wallet.network]}</option>}</Select>}</Field>
            <Field id="co-profileName" label="Nome do perfil" required error={errors.profileName}>{(a) => <Input {...a} value={form.profileName} onChange={set('profileName')} />}</Field>
            <Field id="co-address" label="Endereço da carteira" required error={errors.wallet} hint={wallet ? 'Carteira cadastrada. Altere em Perfil › Carteiras.' : undefined}>{(a) => <Input {...a} readOnly placeholder="Endereço 0x da carteira" value={wallet?.address ?? ''} />}</Field>
            <Field id="co-extra" label="ENS ou carteira secundária (opcional)" srOnlyLabel>{(a) => <Input {...a} placeholder="ENS ou carteira secundária (opcional)" value={form.extra} onChange={set('extra')} className="md:mt-[34px]" />}</Field>
            <Field id="co-type" label="Tipo de carteira" required>{(a) => <Select {...a} value={provider ?? ''} onChange={(e) => setProvider(e.target.value as WalletProvider)}><option value="">Selecione uma carteira</option>{PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</Select>}</Field>
            <Field id="co-referralCode" label="Código de indicação" required error={errors.referralCode}>{(a) => <Input {...a} value={form.referralCode} onChange={set('referralCode')} />}</Field>
            <Field id="co-email" label="E-mail" required error={errors.email}>{(a) => <Input {...a} type="email" value={form.email} onChange={set('email')} autoComplete="email" />}</Field>
            <Field id="co-ens" label="Nome ENS" required error={errors.ens}>{(a) => <div className="flex gap-2"><Select aria-label="Sufixo" disabled className="w-[96px]"><option>.eth</option></Select><Input {...a} value={form.ens} onChange={set('ens')} /></div>}</Field>
          </div>
          <label className="mt-4 flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={useOther} disabled={!wallets.some((w) => w.kind === 'secondary')} onChange={(e) => setUseOther(e.target.checked)} className="h-4 w-4 accent-[#d28a4c]" />
            Usar outra carteira?
            {!wallets.some((w) => w.kind === 'secondary') && <span className="text-sand">(nenhuma carteira secundária cadastrada)</span>}
          </label>
          {walletsQ.isSuccess && !wallets.length && <p role="alert" className="mt-3 text-danger">Você ainda não cadastrou carteiras. <Link to="/profile/wallets" className="underline">Cadastrar carteira</Link></p>}
          <Field id="co-note" label="Observação do colecionador (opcional)" className="mt-4 md:max-w-[369px]">{(a) => <Textarea {...a} value={form.note} onChange={set('note')} />}</Field>
        </form>

        <aside aria-label="Seus NFTs" className="max-lg:rounded-t-[28px] max-lg:bg-surface max-lg:p-5">
          <h2 className="flex justify-between border-b border-line pb-2 text-[18px] font-bold"><span>Seus NFTs</span><span className="text-[16px]">Subtotal</span></h2>
          <ul className="mt-3 space-y-3">
            {!cart ? [0, 1].map((i) => <li key={i}><Skeleton className="h-[70px]" /></li>) : cart.items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 rounded-[6px] bg-ink/40 pr-3 md:bg-surface">
                <div className="h-[70px] w-[70px] shrink-0 overflow-hidden rounded-[6px]"><NftImage image={it.image} alt="" sizes="70px" width={160} /></div>
                <div className="min-w-0 flex-1 text-[14px]"><p className="truncate font-bold">{it.name}</p><p className="text-[12px] text-sand">ID do token: {it.tokenId}</p></div>
                <p className="text-[13px] text-sand">(x {it.quantity})</p>
                <p className="font-bold text-accent-text">{it.lineTotal} ETH</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-center text-[14px]">Tem um código promocional? <Link to="/cart" className="text-accent-text underline">Aplique aqui</Link></p>
          <div className="mt-4" aria-busy={cartQ.isFetching}>{cart ? <SummaryRows cart={cart} /> : <Skeleton className="h-[170px]" />}</div>

          <fieldset className="mt-6">
            <legend className="mb-3 w-full text-center text-[18px] font-bold">Carteira e rede</legend>
            <div className="space-y-2">
              {PROVIDERS.map((p) => (
                <label key={p.id} className={cn('flex cursor-pointer items-center gap-3 rounded-md border px-3 py-3 text-[15px] focus-within:ring-2 focus-within:ring-ring', provider === p.id ? 'border-accent-text' : 'border-line')}>
                  <input type="radio" name="provider" className="sr-only" checked={provider === p.id} onChange={() => { setProvider(p.id); setConnected(false); }} />
                  <span aria-hidden className={cn('h-4 w-4 rounded-full border-2', provider === p.id ? 'border-accent-text bg-accent-text shadow-[inset_0_0_0_3px_#241612]' : 'border-accent/60')} />
                  <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-line text-[12px] text-accent-text">{p.letter}</span>
                  {p.label}
                </label>
              ))}
            </div>
            {wallet && (
              <p className="mt-3 flex items-center justify-between text-[13px] text-sand" role="status">
                <span>{connected ? `Conectada: ${wallet.address.slice(0, 6)}…${wallet.address.slice(-4)}` : 'Carteira ainda não conectada'}</span>
                {connected && <button type="button" className="text-accent-text underline" onClick={() => disconnect.mutate(wallet.id)}>Desconectar</button>}
              </p>
            )}
          </fieldset>
          <Button className="mt-5 w-full" disabled={!cart || busy || pending || unavailable} onClick={openReview}>{stale ? 'Revisar valores atualizados' : 'Confirmar compra'}</Button>
        </aside>
      </div>

      <Dialog open={reviewOpen} onOpenChange={(o) => { if (!busy) setReviewOpen(o); }}>
        <DialogContent className="max-w-[480px] p-6" closeLabel="Fechar revisão">
          <DialogTitle className="text-[18px] font-bold">Revise seu pedido</DialogTitle>
          <DialogDescription className="mt-1 text-[13px] text-sand">Confira os dados antes de enviar. A cotação do servidor é a referência final.</DialogDescription>
          {cart && (
            <div className="mt-4 space-y-4">
              <ul className="space-y-1 text-[14px]">{cart.items.map((i) => <li key={i.id} className="flex justify-between"><span>{i.name} × {i.quantity} ({i.edition})</span><span>{i.lineTotal} ETH</span></li>)}</ul>
              <SummaryRows cart={cart} />
              {wallet && <p className="text-[13px] text-sand">Carteira: {PROVIDERS.find((p) => p.id === provider)?.label} · {NETWORK_LABEL[wallet.network]} · {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}</p>}
              {stale && <p role="alert" className="rounded-md border border-accent p-3 text-[13px]">Os valores foram atualizados enquanto você revisava. Revise o novo total antes de confirmar.</p>}
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" disabled={busy} onClick={() => setReviewOpen(false)}>Voltar</Button>
                {stale ? <Button className="flex-1" onClick={() => setReviewed(cart.quote.version)}>Revisar novos valores</Button>
                  : <Button className="flex-1" disabled={busy} onClick={submit}>{busy ? 'Enviando…' : 'Confirmar e enviar'}</Button>}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
