import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiErrorBody, ErrorCode } from './types';
import { sessionStore } from '@/auth/session';
import { local } from '@/lib/utils';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly fieldErrors?: Record<string, string>;
  readonly details?: unknown;
  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.fieldErrors = body.fieldErrors;
    this.details = body.details;
  }
  /** Falhas transitórias: seguras para repetir (consultas) ou reenviar com a mesma chave de idempotência. */
  get transient() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

const timeoutMs = () => local.read<number>('kurio.apiTimeoutMs') ?? Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 10000);

export const http: AxiosInstance = axios.create({ baseURL: '/api', headers: { Accept: 'application/json' } });

http.interceptors.request.use((config) => {
  config.timeout = timeoutMs();
  const token = sessionStore.getToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  config.headers.set('X-Cart-Id', sessionStore.getGuestCartId());
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (error: AxiosError<ApiErrorBody>) => {
    if (axios.isCancel(error)) throw error;
    if (error.response) {
      const body = error.response.data;
      const known = body && typeof body === 'object' && 'code' in body;
      const fallback: ErrorCode = error.response.status >= 500 ? 'TRANSIENT' : 'UNKNOWN';
      const apiError = new ApiError(error.response.status, known ? body : { code: fallback, message: 'Erro inesperado.' });
      if (apiError.code === 'SESSION_EXPIRED' || apiError.code === 'SESSION_INVALID') sessionStore.expire(apiError.code);
      throw apiError;
    }
    const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
    throw new ApiError(0, {
      code: timedOut ? 'TIMEOUT' : 'NETWORK',
      message: timedOut ? 'A requisição demorou demais.' : 'Sem conexão com o servidor.',
    });
  },
);
