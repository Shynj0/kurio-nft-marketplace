import { useEffect, useRef, useState } from 'react';
import { Outlet, useRouter, useRouterState } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Search as SearchIcon } from 'lucide-react';
import { useSession, sessionStore } from '@/auth/session';
import { connectRealtime } from '@/realtime/socket';
import { announce } from '@/hooks/announce';
import { Header } from './Header';
import { Footer } from './Footer';
import { BottomNav } from './BottomNav';
import { Toasts } from './Toasts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/** Sessão + tempo real: limpa dados privados e recria a conexão Socket.IO a cada troca de usuário. */
function SessionEffects() {
  const qc = useQueryClient();
  const router = useRouter();
  const { userId, expiry } = useSession();

  const prevUser = useRef<string | null>(null);
  useEffect(() => {
    if (prevUser.current !== null) qc.clear(); // só limpa ao sair de um usuário (logout/expiração/troca)
    prevUser.current = userId;
    let stop: (() => void) | undefined;
    const t = setTimeout(() => { stop = connectRealtime(qc); }, 0);
    return () => { clearTimeout(t); stop?.(); }; // cleanup remove listeners e desconecta
  }, [userId, qc]);

  useEffect(() => {
    if (!expiry) return;
    const loc = router.state.location;
    announce('Sua sessão expirou. Entre novamente para continuar de onde parou.', 'error', 9000);
    const isPrivate = ['/checkout', '/profile', '/orders'].some((p) => loc.pathname.startsWith(p));
    sessionStore.clearExpiry();
    if (isPrivate) void router.navigate({ to: '/login', search: { redirect: loc.href } });
  }, [expiry, router]);
  return null;
}

function SearchDialog({ open, onOpenChange, returnFocus }: { open: boolean; onOpenChange: (o: boolean) => void; returnFocus: React.RefObject<HTMLElement | null> }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[20%] max-w-[560px] -translate-y-0 border-b-0 p-5"
        closeLabel="Fechar busca"
        onCloseAutoFocus={(e) => { e.preventDefault(); returnFocus.current?.focus(); }}
      >
        <DialogTitle className="mb-3 text-[16px] font-bold">Buscar NFTs</DialogTitle>
        <DialogDescription className="sr-only">Digite um nome, token ou atributo.</DialogDescription>
        <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onOpenChange(false); void router.navigate({ to: '/', search: { q: q.trim() || undefined }, hash: 'catalogo' }); }}>
          <label htmlFor="global-search" className="sr-only">Termo de busca</label>
          <div className="relative flex-1"><SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-text" aria-hidden /><input id="global-search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex.: Emerald Ape" className="h-10 w-full rounded-md border border-line bg-ink pl-9 pr-3" /></div>
          <Button type="submit">Buscar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RootLayout() {
  const [searchOpen, setSearchOpen] = useState(false);
  const lastFocus = useRef<HTMLElement | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const auth = pathname === '/login' || pathname === '/signup';
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-ink">Pular para o conteúdo</a>
      <SessionEffects />
      <Header onSearch={() => { lastFocus.current = document.activeElement as HTMLElement | null; setSearchOpen(true); }} />
      <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none"><Outlet /></main>
      <div className={auth ? 'max-md:hidden' : undefined}><Footer /></div>
      <BottomNav />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} returnFocus={lastFocus} />
      <Toasts />
    </>
  );
}