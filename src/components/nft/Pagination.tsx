import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Janela de 4 páginas + setas, como no Figma. Cada alteração reflete na URL via onChange. */
export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const start = Math.min(Math.max(1, page - 1), Math.max(1, totalPages - 3));
  const pages = Array.from({ length: Math.min(4, totalPages) }, (_, i) => start + i);
  const base = 'flex h-[30px] min-w-[30px] items-center justify-center rounded-[4px] px-1 text-[14px]';
  return (
    <nav aria-label="Paginação" className="mt-10 flex justify-center gap-2 md:justify-end">
      {page > 1 && (
        <button type="button" className={cn(base, 'bg-surface text-cream hover:bg-line')} aria-label="Página anterior" onClick={() => onChange(page - 1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
      )}
      {pages.map((p) => (
        <button key={p} type="button" aria-label={`Página ${p}`} aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)} className={cn(base, p === page ? 'bg-accent font-bold text-ink' : 'bg-surface text-cream hover:bg-line')}>
          {p}
        </button>
      ))}
      {page < totalPages && (
        <button type="button" className={cn(base, 'bg-surface text-cream hover:bg-line')} aria-label="Próxima página" onClick={() => onChange(page + 1)}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      )}
    </nav>
  );
}
