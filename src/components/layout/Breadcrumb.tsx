import { Link } from '@tanstack/react-router';

export function Breadcrumb({ trail }: { trail: { label: string; to?: '/' | '/cart' }[] }) {
  return (
    <nav aria-label="Você está em" className="text-[16px] font-bold max-md:hidden">
      <ol className="flex flex-wrap gap-1">
        {trail.map((t, i) => (
          <li key={t.label} aria-current={i === trail.length - 1 ? 'page' : undefined}>
            {t.to ? <Link to={t.to} search={t.to === '/' ? {} : undefined} className="hover:text-accent-text">{t.label}</Link> : t.label}
            {i < trail.length - 1 && <span aria-hidden> / </span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
