import { at, fail, readArray, readObject } from './read';
import { FORMAT, parseFormat, parsePetId, type PetId } from './pet';

export type RetiredJson = {
  readonly format: typeof FORMAT;
  readonly retired: readonly PetId[];
};

export const parseRetiredJson = (json: unknown): RetiredJson => {
  const raw = readObject(json, '', ['format', 'retired']);
  const format = parseFormat(raw.format, 'format');
  const seen = new Set<string>();
  const retired = readArray(raw.retired, 'retired').map((value, index) => {
    const field = at('retired', index);
    const id = parsePetId(value, field);
    if (seen.has(id)) {
      fail(field, `${id} is listed twice`);
    }
    seen.add(id);
    return id;
  });
  return { format, retired };
};
