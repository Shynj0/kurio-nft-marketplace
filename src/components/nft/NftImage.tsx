import { cn } from '@/lib/cn';

/** Imagem responsiva do NFT (webp 160/480/960). Largura/altura explícitas evitam CLS. */
export function NftImage({ image, alt, sizes, className, priority, width = 480 }: { image: string; alt: string; sizes: string; className?: string; priority?: boolean; width?: 160 | 480 | 960 }) {
  return (
    <img
      src={`/img/${image}-${width}.webp`}
      srcSet={`/img/${image}-160.webp 160w, /img/${image}-480.webp 480w, /img/${image}-960.webp 960w`}
      sizes={sizes}
      width={480}
      height={480}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      {...({ fetchpriority: priority ? 'high' : 'auto' } as Record<string, string>)}
      decoding="async"
      className={cn('h-full w-full object-cover', className)}
    />
  );
}
