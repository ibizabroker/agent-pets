import { petDescription, subcommandsOf, type CommandSurface } from '@agent-pets/core';

export const COMMAND_LIST_COLUMNS = 57;

const bracketed = (names: readonly string[]): string => `Your pets [${names.join('|')}|…]`;

export const listDescription = (surface: CommandSurface): string => {
  const full = petDescription(surface);
  if (full.length <= COMMAND_LIST_COLUMNS) {
    return full;
  }
  const names = subcommandsOf(surface).map((sub) => sub.name);
  let count = names.length;
  while (count > 0 && bracketed(names.slice(0, count)).length > COMMAND_LIST_COLUMNS) {
    count -= 1;
  }
  return bracketed(names.slice(0, count));
};
