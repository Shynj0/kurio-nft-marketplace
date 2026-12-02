import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import { isApiError } from '@/api/client';
import { useSession } from '@/auth/session';
import { announce } from '@/hooks/announce';
import { keys } from './keys';

export function useFavorites() {
  const { userId } = useSession();
  return useQuery({
    queryKey: keys.favorites(userId ?? 'guest'),
    queryFn: ({ signal }) => api.getFavorites({ signal }),
    enabled: !!userId,
    select: (d) => d.ids,
  });
}

/** Atualização otimista com rollback em caso de falha. */
export function useToggleFavorite() {
  const qc = useQueryClient();
  const { userId } = useSession();
  return useMutation({
    mutationFn: ({ nftId, favorite }: { nftId: string; favorite: boolean }) =>
      favorite ? api.addFavorite(nftId) : api.removeFavorite(nftId),
    onMutate: async ({ nftId, favorite }) => {
      const key = keys.favorites(userId ?? 'guest');
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<{ ids: string[] }>(key);
      const ids = previous?.ids ?? [];
      qc.setQueryData(key, { ids: favorite ? [...new Set([...ids, nftId])] : ids.filter((i) => i !== nftId) });
      return { previous, key };
    },
    onError: (err, vars, ctx) => {
      if (ctx) qc.setQueryData(ctx.key, ctx.previous);
      if (!(isApiError(err) && err.code.startsWith('SESSION'))) {
        announce(vars.favorite ? 'Não foi possível favoritar. Tente novamente.' : 'Não foi possível remover o favorito.', 'error');
      }
    },
    onSuccess: (_d, vars) => announce(vars.favorite ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.', 'success'),
    onSettled: (_d, _e, _v, ctx) => {
      if (ctx) void qc.invalidateQueries({ queryKey: ctx.key });
    },
  });
}
