import { Link } from '@tanstack/react-router';
import { cn } from '@/lib/cn';

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" search={{}} className={cn('text-[16px] font-bold uppercase tracking-[0.12em] text-cream', className)} aria-label="Kurio — página inicial">
      Kurio
    </Link>
  );
}
