import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router';
import { RootLayout } from '@/components/layout/RootLayout';
import { sessionStore } from '@/auth/session';
import { validateHomeSearch } from '@/lib/search';
import { HomePage } from '@/pages/Home';
import { NftDetailPage } from '@/pages/NftDetail';
import { CartPage } from '@/pages/Cart';
import { CheckoutPage } from '@/pages/Checkout';
import { ReceiptPage } from '@/pages/Receipt';
import { AuthPage } from '@/pages/Auth';
import { ProfileLayout } from '@/pages/ProfileLayout';
import { ProfilePage } from '@/pages/Profile';
import { WalletsPage } from '@/pages/Wallets';
import { NotFound } from '@/pages/NotFound';

const rootRoute = createRootRoute({ component: RootLayout, notFoundComponent: NotFound });

/** Fluxos privados: sem sessão, redireciona ao login preservando o destino (retorno ao fluxo anterior). */
const requireAuth = ({ location }: { location: { href: string } }) => {
  if (!sessionStore.getToken()) throw redirect({ to: '/login', search: { redirect: location.href } });
};
const redirectSearch = (s: Record<string, unknown>) => ({ redirect: typeof s.redirect === 'string' && s.redirect.startsWith('/') ? s.redirect : undefined });
const redirectIfAuthed = () => { if (sessionStore.getToken()) throw redirect({ to: '/' }); };

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', validateSearch: validateHomeSearch, component: HomePage });
const nftRoute = createRoute({ getParentRoute: () => rootRoute, path: '/nft/$nftId', component: NftDetailPage });
const cartRoute = createRoute({ getParentRoute: () => rootRoute, path: '/cart', component: CartPage });
const checkoutRoute = createRoute({ getParentRoute: () => rootRoute, path: '/checkout', beforeLoad: requireAuth, component: CheckoutPage });
const orderRoute = createRoute({ getParentRoute: () => rootRoute, path: '/orders/$orderId', beforeLoad: requireAuth, component: ReceiptPage });
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/login', validateSearch: redirectSearch, beforeLoad: redirectIfAuthed, component: () => <AuthPage mode="login" /> });
const signupRoute = createRoute({ getParentRoute: () => rootRoute, path: '/signup', validateSearch: redirectSearch, beforeLoad: redirectIfAuthed, component: () => <AuthPage mode="signup" /> });
const profileRoute = createRoute({ getParentRoute: () => rootRoute, path: '/profile', beforeLoad: requireAuth, component: ProfileLayout });
const profileIndex = createRoute({ getParentRoute: () => profileRoute, path: '/', component: ProfilePage });
const walletsRoute = createRoute({ getParentRoute: () => profileRoute, path: 'wallets', component: WalletsPage });

const routeTree = rootRoute.addChildren([
  indexRoute, nftRoute, cartRoute, checkoutRoute, orderRoute, loginRoute, signupRoute,
  profileRoute.addChildren([profileIndex, walletsRoute]),
]);

export const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true });

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
