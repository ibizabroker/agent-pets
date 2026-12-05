export class FormatError extends Error {
  readonly field: string;

  constructor(field: string, problem: string) {
    super(`${field || 'file'}: ${problem}`);
    this.name = 'FormatError';
    this.field = field;
  }
}

export const fail = (field: string, problem: string): never => {
  throw new FormatError(field, problem);
};

export const at = (field: string, key: string | number): string =>
  typeof key === 'number' ? `${field}[${key}]` : field ? `${field}.${key}` : key;

const show = (value: unknown): string => JSON.stringify(value) ?? String(value);

export const readRecord = (value: unknown, field: string): Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : fail(field, `expected an object, got ${show(value)}`);

export const readObject = <K extends string>(
  value: unknown,
  field: string,
  keys: readonly K[],
): Record<K, unknown> => {
  for (const key of Object.keys(readRecord(value, field))) {
    if (!(keys as readonly string[]).includes(key)) {
      fail(at(field, key), 'is not a known field');
    }
  }
  return value as Record<K, unknown>;
};

export const readArray = (value: unknown, field: string): readonly unknown[] =>
  Array.isArray(value) ? value : fail(field, `expected an array, got ${show(value)}`);

export const readText = (value: unknown, field: string): string =>
  typeof value === 'string' ? value : fail(field, `expected a string, got ${show(value)}`);

export const readString = (value: unknown, field: string): string =>
  typeof value === 'string' && value.trim() !== ''
    ? value
    : fail(field, `expected a non-empty string, got ${show(value)}`);

export const readMatch = (value: unknown, field: string, pattern: RegExp): string => {
  const text = readString(value, field);
  return pattern.test(text) ? text : fail(field, `${show(text)} does not match ${pattern}`);
};

export const readInt = (value: unknown, field: string, min: number): number =>
  Number.isSafeInteger(value) && (value as number) >= min
    ? (value as number)
    : fail(field, `expected an integer >= ${min}, got ${show(value)}`);

export const readPositive = (value: unknown, field: string): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fail(field, `expected a positive number, got ${show(value)}`);

export const readOneOf = <const T extends string | number | boolean>(
  value: unknown,
  field: string,
  options: readonly T[],
): T =>
  options.includes(value as T)
    ? (value as T)
    : fail(field, `expected one of ${options.map(show).join(', ')}, got ${show(value)}`);
