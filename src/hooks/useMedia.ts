import { useSyncExternalStore } from 'react';

/** Reage a media queries (usado para alternar entre diálogo desktop e página cheia no mobile). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
export const useIsDesktop = () => useMedia('(min-width: 768px)');
