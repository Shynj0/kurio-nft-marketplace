import { HttpResponse, delay, type DefaultBodyType, type HttpResponseResolver, type PathParams } from 'msw';
import type { ErrorCode } from '@/api/types';
import { getDb, SESSION_TTL_MS, type UserRec } from './db';
import { getScenario, runtime, type Group } from './scenarios';

export const fail = (status: number, code: ErrorCode, message: string, extra: { fieldErrors?: Record<string, string>; details?: unknown } = {}) =>
  HttpResponse.json({ code, message, ...extra }, { status });

export const ok = <T extends DefaultBodyType>(body: T, status = 200) => HttpResponse.json(body, { status });

/** mulberry32 de 1 passo, para latência "aleatória" porém reproduzível. */
const pseudo = (n: number) => {
  let t = (n * 2654435761) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Resolver = HttpResponseResolver<PathParams, DefaultBodyType>;

/**
 * Envolve um handler com as condições de rede do cenário ativo: latência, falhas de conexão,
 * timeouts e respostas HTTP 4xx/5xx. A lógica de negócio fica no resolver; o transporte, aqui.
 */
export function withNetwork(group: Group, resolver: Resolver): Resolver {
  return async (info) => {
    const sc = getScenario();
    const seq = (runtime.seq[group] = (runtime.seq[group] ?? 0) + 1);
    const { mode, min, max } = sc.latency;
    const ms =
      mode === 'fixed' ? min
      : mode === 'random' ? Math.round(min + pseudo(seq) * (max - min))
      : Math.max(min, max - ((seq - 1) % 5) * Math.round((max - min) / 5)); // respostas fora de ordem
    if (ms > 0) await delay(ms);

    if (sc.flaky && !runtime.flakyHit.has(group)) {
      runtime.flakyHit.add(group);
      return fail(503, 'TRANSIENT', 'Serviço temporariamente indisponível.');
    }
    const f = sc.failures[group];
    if (f === 'network') return HttpResponse.error();
    if (f === 'timeout') await delay('infinite');
    if (f === '500') return fail(500, 'TRANSIENT', 'Erro interno do servidor.');
    if (f === '503') return fail(503, 'TRANSIENT', 'Serviço indisponível.');
    if (f === '429') return fail(429, 'RATE_LIMITED', 'Muitas requisições. Tente novamente em instantes.');
    if (f === '403') return fail(403, 'FORBIDDEN', 'Sem permissão para este recurso.');
    return resolver(info);
  };
}

export type AuthResult = { user: UserRec; token: string } | { error: Response };

/** Valida o token Bearer. Distingue sessão inexistente (SESSION_INVALID) de expirada (SESSION_EXPIRED). */
export function authenticate(request: Request): AuthResult {
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) return { error: fail(401, 'SESSION_INVALID', 'Faça login para continuar.') };
  const token = header.slice(7);
  const db = getDb();
  const s = db.sessions.find((x) => x.token === token);
  if (!s) return { error: fail(401, 'SESSION_INVALID', 'Sessão inválida. Faça login novamente.') };
  if (s.expiresAt <= Date.now()) return { error: fail(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Faça login para continuar.') };
  const user = db.users.find((u) => u.id === s.userId);
  if (!user) return { error: fail(401, 'SESSION_INVALID', 'Sessão inválida.') };
  return { user, token };
}

export const newSessionExpiry = () => Date.now() + SESSION_TTL_MS;
export const randomToken = () => `tok_${crypto.randomUUID().replace(/-/g, '')}`;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const passwordProblem = (pw: string): string | null =>
  pw.length < 8 ? 'A senha deve ter ao menos 8 caracteres.' : !/[A-Za-z]/.test(pw) || !/\d/.test(pw) ? 'Use letras e números.' : null;

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.clone().json()) as T;
  } catch {
    return {} as T;
  }
}
