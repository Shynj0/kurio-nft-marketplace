import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { LogIn, LogOut, Search, ShoppingCart, User } from 'lucide-react';
import { useSession } from '@/auth/session';
import { useCart } from '@/queries/cart';
import { useLogout } from '@/queries/account';
import { Button } from '@/components/ui/button';
import { Logo } from './Logo';
import { notAvailable } from '@/hooks/notAvailable';
import { cn } from '@/lib/cn';

const MARKET_PREFIXES = ['/nft', '/cart', '/checkout', '/orders'];

export function CartBadgeLink({ className }: { className?: string }) {
  const cart = useCart();
  const count = cart.data?.itemCount ?? 0;
  return (
    <Link to="/cart" className={cn('relative inline-flex h-10 w-10 items-center justify-center text-cream hover:text-accent-text', className)} aria-label={`Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}>
      <ShoppingCart className="h-[22px] w-[22px]" aria-hidden />
      <span aria-hidden className="absolute right-0 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold leading-none text-ink">
        {count}
      </span>
    </Link>
  );
}

export function Header({ onSearch }: { onSearch: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { isAuthenticated, user } = useSession();
  const logout = useLogout();
  const navigate = useNavigate();
  const market = MARKET_PREFIXES.some((p) => pathname.startsWith(p));
  const home = pathname === '/';
  const item = (active: boolean) =>
    cn('relative inline-flex h-[70px] items-center px-1 text-[16px] transition-colors hover:text-accent-text', active ? 'text-accent-text' : 'text-cream');
  const underline = <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-accent-text" />;

  return (
    <header className="hidden border-b border-line md:block">
      <div className="container-kurio relative flex h-[70px] items-center justify-between">
        <Logo />
        <nav aria-label="Principal" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 lg:gap-10 md:flex">
          <Link to="/" search={{}} className={item(home)} aria-current={home ? 'page' : undefined}>
            Início
            {home && underline}
          </Link>
          <Link to="/" search={{}} hash="catalogo" className={item(market)} aria-current={market ? 'page' : undefined}>
            Mercado
            {market && underline}
          </Link>
          <button type="button" className={item(false)} onClick={() => notAvailable('A página Criadores')}>
            Criadores
          </button>
          <button type="button" className={item(false)} onClick={() => notAvailable('A página Aprenda')}>
            Aprenda
          </button>
        </nav>
        <div className="flex items-center gap-2 lg:gap-3">
          <button type="button" onClick={onSearch} className="inline-flex h-10 w-10 items-center justify-center text-cream hover:text-accent-text" aria-label="Buscar NFTs">
            <Search className="h-[22px] w-[22px]" aria-hidden />
          </button>
          <CartBadgeLink />
          {isAuthenticated ? (
            <div className="flex items-center gap-1">
              <Button asChild size="sm" className="h-8 px-3 text-[14px]">
                <Link to="/profile">
                  <User className="h-4 w-4" aria-hidden />
                  <span className="max-w-[110px] truncate">{user?.username}</span>
                </Link>
              </Button>
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center text-cream hover:text-accent-text"
                aria-label="Sair"
                disabled={logout.isPending}
                onClick={() => logout.mutate(undefined, { onSuccess: () => void navigate({ to: '/', search: {} }) })}
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden />
              </button>
            </div>
          ) : (
            <Button asChild size="sm" className="h-8 px-3 text-[14px]">
              <Link to="/login" search={{ redirect: undefined }}>
                <LogIn className="h-4 w-4" aria-hidden />
                Entrar
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
