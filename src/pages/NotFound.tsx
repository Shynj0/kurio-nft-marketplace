import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { usePageTitle } from '@/hooks/usePageTitle';

export function NotFound() {
  usePageTitle('Página não encontrada — Kurio');
  return (
    <div className="container-kurio mt-16 flex flex-col items-center gap-4 text-center">
      <p className="text-[64px] font-bold text-accent-text">404</p>
      <h1 className="text-[22px] font-bold">Página não encontrada</h1>
      <p className="text-sand">O endereço que você acessou não existe ou foi movido.</p>
      <Button asChild><Link to="/" search={{}}>Voltar ao início</Link></Button>
    </div>
  );
}
