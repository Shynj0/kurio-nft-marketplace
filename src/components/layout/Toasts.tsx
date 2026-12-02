import { X } from 'lucide-react';
import { dismissToast, useToasts } from '@/hooks/announce';
import { cn } from '@/lib/cn';

/** Região aria-live: feedback acessível para mutations e eventos em tempo real. */
export function Toasts() {
  const toasts = useToasts();
  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed bottom-24 right-4 z-[60] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2 md:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={cn('pointer-events-auto flex items-start gap-3 rounded-md border-l-4 bg-surface px-4 py-3 text-[14px] shadow-xl', t.tone === 'error' ? 'border-danger' : t.tone === 'success' ? 'border-[#8bc48a]' : 'border-accent')}
        >
          <p className="flex-1">{t.text}</p>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Fechar aviso" className="text-sand hover:text-cream"><X className="h-4 w-4" aria-hidden /></button>
        </div>
      ))}
    </div>
  );
}
