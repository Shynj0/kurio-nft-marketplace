import * as React from 'react';
import { Label } from './label';
import { cn } from '@/lib/cn';

interface FieldProps {
  label: string;
  id: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  srOnlyLabel?: boolean;
  children: (a11y: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined; 'aria-required': boolean | undefined }) => React.ReactNode;
}

/** Associa label, dica e mensagem de erro ao controle (aria-describedby / aria-invalid). */
export function Field({ label, id, required, error, hint, className, srOnlyLabel, children }: FieldProps) {
  const errId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id} className={cn(srOnlyLabel && 'sr-only')}>
        {label}
        {required && (
          <span aria-hidden className="ml-1 text-[#f0734a]">
            *
          </span>
        )}
        {required && <span className="sr-only"> (obrigatório)</span>}
      </Label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy, 'aria-required': required || undefined })}
      {hint && !error && (
        <p id={hintId} className="text-[13px] text-sand">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
