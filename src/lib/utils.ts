export const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function makeStorage(kind: 'local' | 'session') {
  const get = () => {
    try {
      return kind === 'local' ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  };
  return {
    read<T>(key: string): T | null {
      try {
        const raw = get()?.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    write(key: string, value: unknown) {
      try {
        get()?.setItem(key, JSON.stringify(value));
      } catch {
        /* quota / modo privado */
      }
    },
    remove(key: string) {
      try {
        get()?.removeItem(key);
      } catch {
        /* noop */
      }
    },
  };
}
export const local = makeStorage('local');
export const session = makeStorage('session');

export const formatDatePt = (iso: string) => {
  const d = new Date(iso);
  const month = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  return `${String(d.getDate()).padStart(2, '0')} ${month.charAt(0).toUpperCase()}${month.slice(1)}, ${d.getFullYear()}`;
};
