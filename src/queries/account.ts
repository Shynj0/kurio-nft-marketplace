import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { useSession, sessionStore } from '@/auth/session';
import type { LoginBody, PasswordChangeBody, Profile, SignupBody, Wallet, WalletInput } from '@/api/types';
import { announce } from '@/hooks/announce';
import { keys } from './keys';

export function useProfile() {
  const { userId } = useSession();
  return useQuery({ queryKey: keys.profile(userId ?? 'guest'), queryFn: ({ signal }) => api.getProfile({ signal }), enabled: !!userId });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  const { userId } = useSession();
  return useMutation({
    mutationFn: (body: Partial<Profile>) => api.updateProfile(body),
    onSuccess: (profile) => {
      qc.setQueryData(keys.profile(userId ?? 'guest'), profile);
      announce('Perfil atualizado.', 'success');
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: PasswordChangeBody) => api.changePassword(body),
    onSuccess: () => announce('Senha alterada com sucesso.', 'success'),
  });
}

export function useWallets() {
  const { userId } = useSession();
  return useQuery({ queryKey: keys.wallets(userId ?? 'guest'), queryFn: ({ signal }) => api.getWallets({ signal }), enabled: !!userId });
}

export function useSaveWallet() {
  const qc = useQueryClient();
  const { userId } = useSession();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: WalletInput }) => (id ? api.updateWallet(id, body) : api.createWallet(body)),
    onSuccess: (wallet: Wallet) => {
      void qc.invalidateQueries({ queryKey: keys.wallets(userId ?? 'guest') });
      announce(wallet.kind === 'primary' ? 'Carteira principal salva.' : 'Carteira secundária salva.', 'success');
    },
  });
}

/** Login/cadastro: autentica, preserva o carrinho do visitante (merge) e entrega o usuário ao fluxo. */
function useAuthMutation<V>(fn: (v: V) => ReturnType<typeof api.login>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: V) => {
      const guestCartId = sessionStore.getGuestCartId();
      const res = await fn(v);
      sessionStore.login({ token: res.token, userId: res.user.id, email: res.user.email, username: res.user.username });
      try {
        await api.mergeCart(guestCartId);
      } catch {
        /* o carrinho do visitante permanece no servidor; o merge é refeito no próximo login */
      }
      return res;
    },
    onSuccess: () => void qc.invalidateQueries(),
  });
}
export const useLogin = () => useAuthMutation((b: LoginBody) => api.login(b));
export const useSignup = () => useAuthMutation((b: SignupBody) => api.signup(b));

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await api.logout();
      } finally {
        sessionStore.logout();
        qc.clear();
      }
    },
  });
}
