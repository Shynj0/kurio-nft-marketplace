import { announce } from './announce';

/** Ações fora do escopo da demonstração não simulam sucesso: informam a indisponibilidade. */
export const notAvailable = (what: string) => announce(`${what} não faz parte desta demonstração.`, 'info');
