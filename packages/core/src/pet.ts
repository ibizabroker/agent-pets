import { parsePetCommand, subcommandsOf, usageOf, type CommandSurface } from './commands';
import type { PetRuntime } from './runtime';
import type { Reply } from './roster';

export const runPet = async (runtime: PetRuntime, input: string | undefined): Promise<Reply> => {
  const cmd = parsePetCommand(input ?? '', runtime.surface);
  if ('error' in cmd) {
    return { kind: 'log', lines: [cmd.error, ...usageOf(runtime.surface).split('\n')] };
  }
  return runtime.command(cmd);
};

export const petDescription = (surface: CommandSurface): string =>
  `Your pets [${subcommandsOf(surface)
    .map((sub) => sub.name)
    .join('|')}]`;

export const usageHint = (editorText: string, surface: CommandSurface): string | undefined => {
  const verb = /^\s*\/pet\s+(\S+)\s/.exec(editorText)?.[1]?.toLowerCase();
  const sub = subcommandsOf(surface).find((s) => s.name === verb && s.args !== '');
  return sub && `/pet ${sub.name} ${sub.args}`;
};
