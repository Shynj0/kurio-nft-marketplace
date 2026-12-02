import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/api/endpoints';
import type { NftListParams } from '@/api/types';
import { keys } from './keys';

export function useNftList(params: NftListParams) {
  return useQuery({
    queryKey: keys.nftList(params),
    queryFn: ({ signal }) => api.listNfts(params, { signal }),
    // Mantém a página anterior enquanto a nova carrega (atualização em segundo plano, sem layout shift).
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useNft(id: string) {
  return useQuery({
    queryKey: keys.nftDetail(id),
    queryFn: ({ signal }) => api.getNft(id, { signal }),
    staleTime: 30_000,
    retry: (count, error) => (error as { transient?: boolean }).transient === true && count < 2,
  });
}
