import { Link, useRouterState } from '@tanstack/react-router';
import { Heart, Home, ScanLine, ShoppingCart, User } from 'lucide-react';
import { useCart } from '@/queries/cart';
import { notAvailable } from '@/hooks/notAvailable';
import { cn } from '@/lib/cn';

/** Navegação inferior do mobile (frame "Explorar coleções"). */
export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const count = useCart().data?.itemCount ?? 0;
  const hidden = ['/login', '/signup', '/checkout', '/orders', '/cart'].some((p) => pathname.startsWith(p)) || pathname.startsWith('/nft/');
  if (hidden) return null;
  const item = (active: boolean) => cn('relative flex h-12 w-12 items-center justify-center rounded-full', active ? 'text-accent-text' : 'text-sand');
  return (
    <nav aria-label="Navegação inferior" className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div className="relative mx-auto flex h-[72px] max-w-[520px] items-center justify-between rounded-t-[36px] bg-surface px-7 shadow-[0_-8px_24px_rgba(0,0,0,0.4)]">
        <Link to="/" search={{}} className={item(pathname === '/')} aria-label="Início"><Home className="h-6 w-6" aria-hidden /></Link>
        <Link to="/" search={{ fav: true }} className={item(false)} aria-label="Favoritos"><Heart className="h-6 w-6" aria-hidden /></Link>
        <span className="w-14" aria-hidden />
        <Link to="/cart" className={item(pathname === '/cart')} aria-label={`Carrinho, ${count} itens`}>
          <ShoppingCart className="h-6 w-6" aria-hidden />
          {count > 0 && <span aria-hidden className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">{count}</span>}
        </Link>
        <Link to="/profile" className={item(pathname.startsWith('/profile'))} aria-label="Perfil"><User className="h-6 w-6" aria-hidden /></Link>
        <button
          type="button"
          onClick={() => notAvailable('A leitura de QR Code')}
          aria-label="Escanear"
          className="absolute left-1/2 top-[-28px] flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-accent text-ink shadow-lg ring-[6px] ring-ink"
        >
          <ScanLine className="h-6 w-6" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
