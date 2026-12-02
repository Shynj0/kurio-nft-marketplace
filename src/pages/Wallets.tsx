import { useEffect, useState } from 'react';
import { useSaveWallet, useWallets } from '@/queries/account';
import type { NetworkKey, Wallet, WalletInput, WalletProvider } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { fieldErrorsOf, formMessage, EMAIL_RE } from '@/lib/forms';
import { usePageTitle } from '@/hooks/usePageTitle';

type F = { displayName: string; alias: string; network: NetworkKey | ''; profileName: string; address: string; provider: WalletProvider | ''; referralCode: string; email: string; ens: string };
const EMPTY: F = { displayName: '', alias: '', network: '', profileName: '', address: '', provider: '', referralCode: '', email: '', ens: '' };
const toF = (w: Wallet): F => ({ ...w, ens: w.ens.replace(/\.eth$/, '') });

function WalletForm({ kind, wallet, prefill }: { kind: 'primary' | 'secondary'; wallet?: Wallet; prefill?: F }) {
  const save = useSaveWallet();
  const [f, setF] = useState<F>(wallet ? toF(wallet) : prefill ?? EMPTY);
  const [lerr, setLerr] = useState<Record<string, string>>({});
  useEffect(() => { if (wallet) setF(toF(wallet)); }, [wallet]);
  useEffect(() => { if (prefill && !wallet) setF(prefill); }, [prefill, wallet]);
  const err = { ...fieldErrorsOf(save.error), ...lerr };
  const p = `wl-${kind}`;
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    (['displayName', 'alias', 'profileName', 'referralCode'] as const).forEach((k) => { if (!f[k].trim()) v[k] = 'Campo obrigatório.'; });
    if (!f.network) v.network = 'Selecione uma rede.';
    if (!f.provider) v.provider = 'Selecione uma carteira.';
    if (!EMAIL_RE.test(f.email)) v.email = 'Informe um e-mail válido.';
    if (f.network === 'solana' ? !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(f.address) : !/^0x[a-fA-F0-9]{40}$/.test(f.address)) v.address = f.network === 'solana' ? 'Endereço Solana inválido.' : 'Endereço 0x inválido (42 caracteres).';
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(f.ens)) v.ens = 'Informe um nome ENS válido.';
    setLerr(v);
    if (Object.keys(v).length) return void document.getElementById(`${p}-${Object.keys(v)[0]}`)?.focus();
    const body: WalletInput = { ...(f as Required<F>), ens: `${f.ens}.eth`, kind, network: f.network as NetworkKey, provider: f.provider as WalletProvider };
    save.mutate({ id: wallet?.id, body });
  };

  return (
    <form noValidate onSubmit={submit} aria-label={kind === 'primary' ? 'Carteira principal' : 'Carteira secundária'}>
      <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        <Field id={`${p}-displayName`} label="Nome de exibição" required error={err.displayName}>{(a) => <Input {...a} value={f.displayName} onChange={set('displayName')} />}</Field>
        <Field id={`${p}-alias`} label="Apelido da carteira" required error={err.alias}>{(a) => <Input {...a} value={f.alias} onChange={set('alias')} />}</Field>
        <Field id={`${p}-network`} label="Rede" required error={err.network}>{(a) => <Select {...a} value={f.network} onChange={set('network')}><option value="">Selecione uma rede</option><option value="ethereum">Ethereum</option><option value="polygon">Polygon</option><option value="solana">Solana</option></Select>}</Field>
        <Field id={`${p}-profileName`} label="Nome do perfil" required error={err.profileName}>{(a) => <Input {...a} value={f.profileName} onChange={set('profileName')} />}</Field>
        <Field id={`${p}-address`} label="Endereço da carteira" required error={err.address}>{(a) => <Input {...a} placeholder="Endereço 0x da carteira" value={f.address} onChange={set('address')} />}</Field>
        <Field id={`${p}-provider`} label="Tipo de carteira" required error={err.provider}>{(a) => <Select {...a} value={f.provider} onChange={set('provider')}><option value="">Selecione uma carteira</option><option value="metamask">MetaMask</option><option value="walletconnect">WalletConnect</option><option value="coinbase">Coinbase Wallet</option></Select>}</Field>
        <Field id={`${p}-referralCode`} label="Código de indicação" required error={err.referralCode}>{(a) => <Input {...a} value={f.referralCode} onChange={set('referralCode')} />}</Field>
        <Field id={`${p}-email`} label="E-mail" required error={err.email}>{(a) => <Input {...a} type="email" value={f.email} onChange={set('email')} />}</Field>
        <Field id={`${p}-ens`} label="Nome ENS" required error={err.ens}>{(a) => <div className="flex gap-2"><Select aria-label="Sufixo" disabled className="w-[96px]"><option>.eth</option></Select><Input {...a} value={f.ens} onChange={set('ens')} /></div>}</Field>
      </div>
      {formMessage(save.error) && <p role="alert" className="mt-3 text-danger">{formMessage(save.error)}</p>}
      <Button type="submit" className="mt-6" disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar carteira'}</Button>
    </form>
  );
}

export function WalletsPage() {
  usePageTitle('Carteiras — Kurio');
  const q = useWallets();
  const [addSecondary, setAddSecondary] = useState(false);
  const [same, setSame] = useState(false);
  if (q.isPending) return <div className="space-y-4" aria-busy="true"><Skeleton className="h-8 w-64" /><Skeleton className="h-[360px]" /></div>;
  if (q.isError) return <p role="alert" className="text-danger">Não foi possível carregar as carteiras. <button className="underline" onClick={() => void q.refetch()}>Tentar novamente</button></p>;
  const primary = q.data.find((w) => w.kind === 'primary');
  const secondary = q.data.find((w) => w.kind === 'secondary');
  return (
    <div>
      <section aria-labelledby="w1">
        <h1 id="w1" className="text-[18px] font-bold">Carteira principal</h1>
        <p className="mb-5 text-[13px] text-sand">Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.</p>
        <WalletForm kind="primary" wallet={primary} />
      </section>
      <section aria-labelledby="w2" className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="w2" className="text-[18px] font-bold">Carteira secundária</h2>
          {!secondary && (
            <div className="flex items-center gap-4 text-[14px]">
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#d28a4c]" checked={same} disabled={!primary} onChange={(e) => { setSame(e.target.checked); if (e.target.checked) setAddSecondary(true); }} />Igual à carteira principal</label>
              <Button variant="ghost" size="sm" onClick={() => setAddSecondary(true)}>Adicionar</Button>
            </div>
          )}
        </div>
        {secondary || addSecondary ? <div className="mt-4"><WalletForm kind="secondary" wallet={secondary} prefill={same && primary ? { ...toF(primary), alias: `${primary.alias} (cópia)` } : undefined} /></div>
          : <p className="mt-1 text-[13px] text-sand">Você ainda não adicionou uma carteira secundária.</p>}
      </section>
    </div>
  );
}
