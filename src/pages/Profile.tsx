import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { useChangePassword, useProfile, useUpdateProfile } from '@/queries/account';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { fieldErrorsOf, formMessage, EMAIL_RE } from '@/lib/forms';
import { usePageTitle } from '@/hooks/usePageTitle';

/** Reduz a imagem para 256px (JPEG) antes de enviar como data URL. */
async function resizeAvatar(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const s = Math.min(bmp.width, bmp.height);
  canvas.getContext('2d')?.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function ProfilePage() {
  usePageTitle('Meu perfil — Kurio');
  const q = useProfile();
  const update = useUpdateProfile();
  const pw = useChangePassword();
  const [f, setF] = useState({ displayName: '', username: '', email: '', walletAlias: '', ens: '' });
  const [lerr, setLerr] = useState<Record<string, string>>({});
  const [p, setP] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [perr, setPerr] = useState<Record<string, string>>({});
  const file = useRef<HTMLInputElement>(null);
  const [avatarErr, setAvatarErr] = useState<string>();

  useEffect(() => { if (q.data) setF({ displayName: q.data.displayName, username: q.data.username, email: q.data.email, walletAlias: q.data.walletAlias, ens: q.data.ens.replace(/\.eth$/, '') }); }, [q.data]);

  const errs = { ...fieldErrorsOf(update.error), ...lerr };
  const perrs = { ...fieldErrorsOf(pw.error), ...perr };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!f.displayName.trim()) v.displayName = 'Informe o nome de exibição.';
    if (f.username.trim().length < 3) v.username = 'Use ao menos 3 caracteres.';
    if (!EMAIL_RE.test(f.email)) v.email = 'Informe um e-mail válido.';
    if (!f.walletAlias.trim()) v.walletAlias = 'Informe o apelido da carteira.';
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(f.ens)) v.ens = 'Informe um nome ENS válido.';
    setLerr(v);
    if (Object.keys(v).length) return;
    update.mutate({ ...f, ens: `${f.ens}.eth` });
  };
  const savePw = (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!p.currentPassword) v.currentPassword = 'Informe a senha atual.';
    if (p.newPassword.length < 8 || !/[A-Za-z]/.test(p.newPassword) || !/\d/.test(p.newPassword)) v.newPassword = 'Use 8+ caracteres com letras e números.';
    if (p.confirmPassword !== p.newPassword) v.confirmPassword = 'As senhas não conferem.';
    setPerr(v);
    if (Object.keys(v).length) return;
    pw.mutate(p, { onSuccess: () => setP({ currentPassword: '', newPassword: '', confirmPassword: '' }) });
  };
  const onAvatar = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file0 = ev.target.files?.[0];
    ev.target.value = '';
    if (!file0) return;
    if (!file0.type.startsWith('image/')) return setAvatarErr('Selecione um arquivo de imagem.');
    if (file0.size > 5 * 1024 * 1024) return setAvatarErr('A imagem deve ter até 5 MB.');
    setAvatarErr(undefined);
    try { update.mutate({ avatarUrl: await resizeAvatar(file0) }); } catch { setAvatarErr('Não foi possível processar a imagem.'); }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (q.isPending) return <div className="space-y-4" aria-busy="true"><Skeleton className="h-8 w-64" /><Skeleton className="h-[300px]" /></div>;
  if (q.isError) return <p role="alert" className="text-danger">Não foi possível carregar o perfil. <button className="underline" onClick={() => void q.refetch()}>Tentar novamente</button></p>;

  return (
    <div>
      <form noValidate onSubmit={save} aria-label="Perfil do colecionador">
        <h1 className="text-[18px] font-bold">Perfil do colecionador</h1>
        <div className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          <Field id="pf-displayName" label="Nome de exibição" required error={errs.displayName}>{(a) => <Input {...a} value={f.displayName} onChange={set('displayName')} />}</Field>
          <Field id="pf-username" label="Nome de usuário" required error={errs.username}>{(a) => <Input {...a} value={f.username} onChange={set('username')} />}</Field>
          <Field id="pf-email" label="E-mail" required error={errs.email}>{(a) => <Input {...a} type="email" value={f.email} onChange={set('email')} />}</Field>
          <Field id="pf-ens" label="Nome ENS" required error={errs.ens}>{(a) => <div className="flex gap-2"><Select aria-label="Sufixo" disabled className="w-[96px]"><option>.eth</option></Select><Input {...a} value={f.ens} onChange={set('ens')} /></div>}</Field>
          <Field id="pf-walletAlias" label="Apelido da carteira" required error={errs.walletAlias}>{(a) => <Input {...a} value={f.walletAlias} onChange={set('walletAlias')} />}</Field>
          <div>
            <p className="mb-2 text-[15px] font-medium" id="avatar-label">Avatar</p>
            <div className="flex items-center gap-4">
              <div className="flex h-[44px] w-[44px] items-center justify-center overflow-hidden rounded-full bg-surface text-accent-text">
                {q.data.avatarUrl ? <img src={q.data.avatarUrl} alt="Seu avatar" width={44} height={44} className="h-full w-full object-cover" /> : <ImageIcon className="h-5 w-5" aria-hidden />}
              </div>
              <input ref={file} type="file" accept="image/*" className="sr-only" aria-labelledby="avatar-label" tabIndex={-1} onChange={onAvatar} />
              <Button type="button" size="sm" disabled={update.isPending} onClick={() => file.current?.click()}>Alterar</Button>
              <Button type="button" variant="ghost" size="sm" disabled={!q.data.avatarUrl || update.isPending} onClick={() => update.mutate({ avatarUrl: null })}>Remover</Button>
            </div>
            {(avatarErr || errs.avatar) && <p role="alert" className="mt-2 text-[13px] text-danger">{avatarErr ?? errs.avatar}</p>}
          </div>
        </div>
        {formMessage(update.error) && <p role="alert" className="mt-3 text-danger">{formMessage(update.error)}</p>}
        <Button type="submit" className="mt-6" disabled={update.isPending}>{update.isPending ? 'Salvando…' : 'Salvar perfil'}</Button>
      </form>

      <form noValidate onSubmit={savePw} aria-label="Alterar senha" className="mt-10 max-w-[368px]">
        <h2 className="text-[18px] font-bold">Alterar senha</h2>
        <div className="mt-4 space-y-5">
          <Field id="pw-current" label="Senha atual" error={perrs.currentPassword}>{(a) => <Input {...a} type="password" autoComplete="current-password" value={p.currentPassword} onChange={(e) => setP({ ...p, currentPassword: e.target.value })} />}</Field>
          <Field id="pw-new" label="Nova senha" error={perrs.newPassword}>{(a) => <Input {...a} type="password" autoComplete="new-password" value={p.newPassword} onChange={(e) => setP({ ...p, newPassword: e.target.value })} />}</Field>
          <Field id="pw-confirm" label="Confirmar nova senha" error={perrs.confirmPassword}>{(a) => <Input {...a} type="password" autoComplete="new-password" value={p.confirmPassword} onChange={(e) => setP({ ...p, confirmPassword: e.target.value })} />}</Field>
        </div>
        <Button type="submit" className="mt-6" disabled={pw.isPending}>{pw.isPending ? 'Salvando…' : 'Salvar'}</Button>
      </form>
    </div>
  );
}
