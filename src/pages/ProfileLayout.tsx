import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { AlertTriangle, Download, Heart, LogOut, MapPin, ShoppingCart, TrendingUp, User } from 'lucide-react';
import { useLogout } from '@/queries/account';
import { notAvailable } from '@/hooks/notAvailable';
import { cn } from '@/lib/cn';

export function ProfileLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const logout = useLogout();
  const navigate = useNavigate();
  const row = (active: boolean) => cn('relative flex w-full items-center gap-3 px-3 py-[9px] text-left text-[15px] text-accent-text hover:bg-accent/10', active && 'before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-accent');
  const stub = (Icon: typeof User, label: string, what: string) => (
    <li key={label}><button type="button" className={row(false)} onClick={() => notAvailable(what)}><Icon className="h-4 w-4" aria-hidden />{label}</button></li>
  );
  return (
    <div className="container-kurio mt-6 grid gap-8 md:mt-[28px] md:grid-cols-[274px_1fr] md:gap-[24px]">
      <nav aria-label="Minha conta" className="self-start bg-surface pt-3">
        <h2 className="px-3 pb-2 text-[18px] font-bold">Meu perfil</h2>
        <ul>
          <li><Link to="/profile" className={row(pathname === '/profile')} aria-current={pathname === '/profile' ? 'page' : undefined}><User className="h-4 w-4" aria-hidden />Dados do perfil</Link></li>
          <li><Link to="/profile/wallets" className={row(pathname.startsWith('/profile/wallets'))} aria-current={pathname.startsWith('/profile/wallets') ? 'page' : undefined}><MapPin className="h-4 w-4" aria-hidden />Carteiras</Link></li>
          {stub(ShoppingCart, 'Atividade', 'A página de atividade')}
          <li><Link to="/" search={{ fav: true }} className={row(false)}><Heart className="h-4 w-4" aria-hidden />Lista de interesse</Link></li>
          {stub(TrendingUp, 'Ofertas', 'A página de ofertas')}
          {stub(Download, 'Arquivos baixados', 'Os arquivos baixados')}
          {stub(AlertTriangle, 'Suporte', 'O suporte')}
        </ul>
        <button type="button" disabled={logout.isPending} onClick={() => logout.mutate(undefined, { onSuccess: () => void navigate({ to: '/', search: {} }) })} className={cn(row(false), 'mt-1 border-t border-accent/40 font-bold')}><LogOut className="h-4 w-4" aria-hidden />Sair</button>
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
