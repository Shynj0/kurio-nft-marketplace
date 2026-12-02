import { isApiError } from '@/api/client';
export const fieldErrorsOf = (err: unknown): Record<string, string> => (isApiError(err) && err.fieldErrors ? err.fieldErrors : {});
export const formMessage = (err: unknown) =>
  isApiError(err) ? (err.fieldErrors && Object.keys(err.fieldErrors).length ? undefined : err.message) : err ? 'Erro inesperado. Tente novamente.' : undefined;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
