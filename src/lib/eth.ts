/**
 * Aritmética decimal exata para valores em ETH.
 * Valores trafegam como strings decimais ("1.19") e são calculados em wei (BigInt, 18 casas),
 * nunca como `number`, para evitar erros de ponto flutuante.
 */
const DECIMALS = 18;
const SCALE = 10n ** BigInt(DECIMALS);
const DECIMAL_RE = /^\d+(\.\d{1,18})?$/;

export type EthString = string;

export function isEthString(value: string): boolean {
  return DECIMAL_RE.test(value.trim());
}

export function toWei(value: EthString): bigint {
  const v = value.trim();
  if (!DECIMAL_RE.test(v)) throw new Error(`Valor ETH inválido: "${value}"`);
  const [int, frac = ''] = v.split('.');
  return BigInt(int) * SCALE + BigInt(frac.padEnd(DECIMALS, '0'));
}

export function fromWei(wei: bigint, minDecimals = 2): EthString {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const int = abs / SCALE;
  let frac = (abs % SCALE).toString().padStart(DECIMALS, '0').replace(/0+$/, '');
  while (frac.length < minDecimals) frac += '0';
  return `${negative ? '-' : ''}${int}${frac ? `.${frac}` : ''}`;
}

export const addEth = (a: EthString, b: EthString) => fromWei(toWei(a) + toWei(b));
export const subEth = (a: EthString, b: EthString) => fromWei(toWei(a) - toWei(b));
export const mulEth = (a: EthString, qty: number) => {
  if (!Number.isInteger(qty) || qty < 0) throw new Error('Quantidade deve ser inteira');
  return fromWei(toWei(a) * BigInt(qty));
};
export const sumEth = (values: EthString[]) => fromWei(values.reduce((acc, v) => acc + toWei(v), 0n));
export const compareEth = (a: EthString, b: EthString) => {
  const x = toWei(a);
  const y = toWei(b);
  return x === y ? 0 : x > y ? 1 : -1;
};
/** Percentual em basis points (1000 = 10%). */
export const pctEth = (a: EthString, bps: number) => fromWei((toWei(a) * BigInt(bps)) / 10000n);
