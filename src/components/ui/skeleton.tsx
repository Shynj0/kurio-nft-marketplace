import { cn } from '@/lib/cn';

/** Placeholder com efeito shimmer. Sempre receba dimensões do conteúdo real para evitar layout shift. */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('skeleton', className)} {...props} />;
}
