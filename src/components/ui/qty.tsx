import { Minus, Plus } from 'lucide-react';

/** Stepper de quantidade inteira com limites; botões nomeados para leitores de tela. */
export function QtyStepper({ value, min = 1, max, onChange, label, disabled }: { value: number; min?: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  const btn = 'flex h-8 w-8 items-center justify-center rounded-full bg-accent text-ink hover:bg-accent-text disabled:opacity-40';
  return (
    <div role="group" aria-label={`Quantidade de ${label}`} className="inline-flex items-center gap-3">
      <button type="button" className={btn} aria-label={`Diminuir quantidade de ${label}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}><Minus className="h-4 w-4" aria-hidden /></button>
      <output aria-live="polite" className="min-w-[1.5ch] text-center text-[18px] font-medium">{value}</output>
      <button type="button" className={btn} aria-label={`Aumentar quantidade de ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Plus className="h-4 w-4" aria-hidden /></button>
    </div>
  );
}
