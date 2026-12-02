import { useState } from 'react';
import { Link, useRouter, useSearch } from '@tanstack/react-router';
import { Eye, EyeOff } from 'lucide-react';
import { useLogin, useSignup } from '@/queries/account';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Logo } from '@/components/layout/Logo';
import { useIsDesktop } from '@/hooks/useMedia';
import { notAvailable } from '@/hooks/notAvailable';
import { fieldErrorsOf, formMessage, EMAIL_RE } from '@/lib/forms';
import { usePageTitle } from '@/hooks/usePageTitle';
import { cn } from '@/lib/cn';

function Password({ id, label, value, onChange, error, autoComplete }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label} srOnlyLabel error={error} required>
      {(a) => (
        <div className="relative">
          <Input {...a} type={show ? 'text' : 'password'} placeholder={label} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className="pr-10" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={show} className="absolute right-3 top-1/2 -translate-y-1/2 text-accent-text">
            {show ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      )}
    </Field>
  );
}

function Social({ mobile }: { mobile?: boolean }) {
  const cls = 'h-10 w-full justify-center border-line text-[13px] text-sand';
  return (
    <>
      <p className="relative my-4 text-center text-[13px] before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-line"><span className={cn('relative px-3', mobile ? 'bg-ink' : 'bg-surface')}>Ou continue com</span></p>
      <div className="space-y-3">
        <Button type="button" variant="outline" className={cls} onClick={() => notAvailable('O login com Google')}><span aria-hidden className="font-bold text-[#4285f4]">G</span> Continuar com Google</Button>
        <Button type="button" variant="outline" className={cls} onClick={() => notAvailable('O login com Facebook')}><span aria-hidden className="font-bold text-[#3b5998]">f</span> Continuar com Facebook</Button>
      </div>
    </>
  );
}

function AuthForm({ mode, mobile }: { mode: 'login' | 'signup'; mobile: boolean }) {
  const router = useRouter();
  const search = useSearch({ strict: false }) as { redirect?: string };
  const login = useLogin();
  const signup = useSignup();
  const m = mode === 'login' ? login : signup;
  const [f, setF] = useState({ username: '', email: '', password: '', confirmPassword: '' });
  const [local, setLocal] = useState<Record<string, string>>({});
  const server = fieldErrorsOf(m.error);
  const err = { ...server, ...local };
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (mode === 'signup' && f.username.trim().length < 3) v.username = 'Use ao menos 3 caracteres.';
    if (!EMAIL_RE.test(f.email.trim())) v.email = 'Informe um e-mail válido.';
    if (!f.password) v.password = 'Informe sua senha.';
    else if (mode === 'signup' && (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password))) v.password = 'Use 8+ caracteres com letras e números.';
    if (mode === 'signup' && f.confirmPassword !== f.password) v.confirmPassword = 'As senhas não conferem.';
    setLocal(v);
    if (Object.keys(v).length) return void document.getElementById(`auth-${Object.keys(v)[0]}`)?.focus();
    m.reset();
    const done = () => router.history.push(search.redirect && search.redirect.startsWith('/') ? search.redirect : '/');
    if (mode === 'login') login.mutate({ email: f.email.trim(), password: f.password }, { onSuccess: done });
    else signup.mutate({ ...f, username: f.username.trim(), email: f.email.trim() }, { onSuccess: done });
  };

  const message = formMessage(m.error);
  return (
    <form noValidate onSubmit={submit} aria-label={mode === 'login' ? 'Entrar' : 'Criar conta'}>
      {!mobile && (
        <div className="mb-3 flex justify-center gap-0 text-[18px]" role="tablist">
          <Link to="/login" search={{ redirect: search.redirect }} role="tab" aria-selected={mode === 'login'} className={cn('border-r border-accent px-3', mode === 'login' ? 'text-accent-text' : 'text-cream')}>Entrar</Link>
          <Link to="/signup" search={{ redirect: search.redirect }} role="tab" aria-selected={mode === 'signup'} className={cn('px-3', mode === 'signup' ? 'text-accent-text' : 'text-cream')}>Criar conta</Link>
        </div>
      )}
      <p className={cn('mb-5 text-center text-[13px]', mobile && 'sr-only')}>{mode === 'login' ? 'Entre para gerenciar sua carteira, coleção e perfil de criador.' : 'Crie seu perfil de colecionador e conecte uma carteira quando quiser.'}</p>
      <div className="space-y-3">
        {mode === 'signup' && <Field id="auth-username" label="Nome de usuário" srOnlyLabel required error={err.username}>{(a) => <Input {...a} placeholder="Nome de usuário" autoComplete="username" value={f.username} onChange={(e) => set('username')(e.target.value)} />}</Field>}
        <Field id="auth-email" label="E-mail" srOnlyLabel required error={err.email}>{(a) => <Input {...a} type="email" placeholder={mode === 'login' ? 'contato@email.com' : 'Digite seu e-mail'} autoComplete="email" value={f.email} onChange={(e) => set('email')(e.target.value)} />}</Field>
        <Password id="auth-password" label="Senha" value={f.password} onChange={set('password')} error={err.password} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        {mode === 'signup' && <Password id="auth-confirmPassword" label="Confirmar senha" value={f.confirmPassword} onChange={set('confirmPassword')} error={err.confirmPassword} autoComplete="new-password" />}
      </div>
      {mode === 'login' && <button type="button" className="ml-auto mt-2 block text-[13px] text-accent-text" onClick={() => notAvailable('A recuperação de senha')}>Esqueceu a senha?</button>}
      {message && <p role="alert" className="mt-3 text-center text-[13px] text-danger">{message}</p>}
      <Button type="submit" className="mt-4 h-10 w-full" disabled={m.isPending}>{m.isPending ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mobile ? 'Criar perfil' : 'Criar conta'}</Button>
      <Social mobile={mobile} />
      {mobile && (
        <p className="mt-8 text-center text-[15px] text-sand">
          {mode === 'login' ? <>Novo na Kurio? <Link to="/signup" search={{ redirect: search.redirect }} className="text-cream underline">Crie uma conta</Link></> : <>Já tem uma conta? <Link to="/login" search={{ redirect: search.redirect }} className="text-cream underline">Entre</Link></>}
        </p>
      )}
    </form>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  usePageTitle(mode === 'login' ? 'Entrar — Kurio' : 'Criar conta — Kurio');
  const desktop = useIsDesktop();
  const router = useRouter();
  if (!desktop) {
    return (
      <div className="container-kurio flex min-h-dvh flex-col justify-center py-10">
        <div className="mb-10 text-center"><Logo className="text-[40px]" /></div>
        <h1 className="mb-6 text-center text-[22px] font-bold">{mode === 'login' ? 'Entrar' : 'Criar perfil de colecionador'}</h1>
        <AuthForm mode={mode} mobile />
      </div>
    );
  }
  return (
    <div className="min-h-[70vh]">
      <Dialog open onOpenChange={(o) => !o && router.history.push('/')}>
        <DialogContent className="max-w-[500px] px-12 pb-9 pt-10" closeLabel="Fechar">
          <DialogTitle className="sr-only">{mode === 'login' ? 'Entrar' : 'Criar conta'}</DialogTitle>
          <DialogDescription className="sr-only">Acesse ou crie sua conta Kurio.</DialogDescription>
          <AuthForm mode={mode} mobile={false} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
