import { Link } from '@tanstack/react-router';
import { Facebook, Instagram, Linkedin, Twitter, Youtube } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Logo } from './Logo';
import { notAvailable } from '@/hooks/notAvailable';
import { announce } from '@/hooks/announce';
import type { CategoryKey } from '@/api/types';

const FEATURES = [
  { letter: 'W', title: 'Segurança da carteira', text: 'Proteja sua carteira e colecione arte digital verificada com confiança.' },
  { letter: 'C', title: 'Criadores em destaque', text: 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.' },
  { letter: 'D', title: 'Alertas de lançamentos', text: 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.' },
];

const COLLECTIONS: { label: string; category: CategoryKey }[] = [
  { label: 'Arte digital', category: 'arte-digital' }, { label: 'Fotografia', category: 'fotografia' }, { label: 'Música', category: 'musica' },
  { label: 'Arte 3D', category: 'arte-3d' }, { label: 'Utilidade', category: 'utilidade' },
];

const linkCls = 'text-left text-[14px] text-cream hover:text-accent-text';

function Newsletter() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setError('Informe um e-mail válido.');
        setError(undefined);
        announce('O cadastro de alertas não faz parte desta demonstração.', 'info');
      }}
    >
      <h3 className="text-[18px] font-bold leading-[1.1]">Antecipe-se ao próximo lançamento</h3>
      <div className="flex">
        <label htmlFor="newsletter-email" className="sr-only">E-mail para alertas de lançamentos</label>
        <Input id="newsletter-email" type="email" inputMode="email" placeholder="digite seu e-mail..." value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'newsletter-error' : undefined} className="h-10 rounded-r-none border-0 bg-strip" />
        <Button type="submit" className="h-10 rounded-l-none">Enviar</Button>
      </div>
      {error && <p id="newsletter-error" role="alert" className="text-[13px] text-danger">{error}</p>}
      <p className="text-[13px] text-sand">Receba lançamentos selecionados, histórias de criadores e novidades do mercado.</p>
    </form>
  );
}

export function Footer() {
  return (
    <footer className="container-kurio mt-24 pb-[120px] md:pb-10" aria-label="Rodapé">
      <div className="bg-surface px-6 py-9 md:px-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[265px_265px_265px_1fr] lg:gap-0">
          {FEATURES.map((f, i) => (
            <div key={f.letter} className={`flex flex-col gap-3 lg:pr-6 ${i > 0 ? 'lg:border-l lg:border-accent lg:pl-6' : ''}`}>
              <span aria-hidden className="flex h-[66px] w-[66px] items-center justify-center rounded-full bg-accent text-[26px] font-bold text-ink">{f.letter}</span>
              <h3 className="text-[16px] font-bold">{f.title}</h3>
              <p className="max-w-[185px] text-[14px] text-sand">{f.text}</p>
            </div>
          ))}
          <div className="lg:border-l lg:border-accent lg:pl-6"><Newsletter /></div>
        </div>
      </div>
      <div className="grid gap-3 bg-strip px-6 py-5 text-[13px] md:grid-cols-4 md:items-center md:px-12">
        <Logo className="text-[14px]" />
        <p>Feito para colecionadores, criadores e cultura</p>
        <a href="mailto:contato@email.com" className="hover:text-accent-text">contato@email.com</a>
        <a href="tel:+551140028922" className="hover:text-accent-text">+55 11 4002 8922</a>
      </div>
      <div className="grid gap-8 bg-surface px-6 py-8 sm:grid-cols-2 md:grid-cols-4 md:px-12">
        <nav aria-label="Meu perfil" className="flex flex-col gap-2">
          <h3 className="mb-1 text-[16px] font-bold">Meu perfil</h3>
          <Link to="/profile" className={linkCls}>Meu perfil</Link>
          {['Minha coleção', 'Atividade', 'Estúdio do criador'].map((l) => (
            <button key={l} type="button" className={linkCls} onClick={() => notAvailable(`“${l}”`)}>{l}</button>
          ))}
          <Link to="/" search={{ fav: true }} className={linkCls}>Lista de interesse</Link>
        </nav>
        <nav aria-label="Central de ajuda" className="flex flex-col gap-2">
          <h3 className="mb-1 text-[16px] font-bold">Central de ajuda</h3>
          {['Central de ajuda', 'Como comprar NFTs', 'Carteira e segurança', 'Política do mercado', 'Denunciar item'].map((l) => (
            <button key={l} type="button" className={linkCls} onClick={() => notAvailable(`“${l}”`)}>{l}</button>
          ))}
        </nav>
        <nav aria-label="Coleções" className="flex flex-col gap-2">
          <h3 className="mb-1 text-[16px] font-bold">Coleções</h3>
          {COLLECTIONS.map((c) => (
            <Link key={c.category} to="/" search={{ category: c.category }} className={linkCls}>{c.label}</Link>
          ))}
        </nav>
        <div className="flex flex-col gap-3">
          <h3 className="text-[16px] font-bold">Redes sociais</h3>
          <ul className="flex gap-2">
            {[
              [Facebook, 'Facebook', 'https://facebook.com'], [Instagram, 'Instagram', 'https://instagram.com'], [Twitter, 'Twitter', 'https://twitter.com'],
              [Linkedin, 'LinkedIn', 'https://linkedin.com'], [Youtube, 'YouTube', 'https://youtube.com'],
            ].map(([Icon, name, href]) => {
              const I = Icon as typeof Facebook;
              return (
                <li key={name as string}>
                  <a href={href as string} target="_blank" rel="noopener noreferrer" aria-label={`${name} (abre em nova aba)`} className="flex h-8 w-8 items-center justify-center border border-accent/60 text-accent-text hover:bg-accent/15">
                    <I className="h-4 w-4" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
          <h3 className="mt-3 text-[16px] font-bold">Carteiras compatíveis</h3>
          <p className="w-fit rounded-[4px] bg-strip px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-accent-text">
            Metamask • WalletConnect • Coinbase
          </p>
        </div>
      </div>
      <p className="py-4 text-center text-[13px]">© 2026 Kurio. Propriedade digital para todos.</p>
    </footer>
  );
}
