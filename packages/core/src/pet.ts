import { parsePetCommand, subcommandsOf, usageOf, type CommandSurface } from './commands';
import type { PetRuntime } from './runtime';
import type { Reply } from './roster';

export const SURFACE: CommandSurface = { forceImage: false };

export const runPet = async (runtime: PetRuntime, input: string | undefined): Promise<Reply> => {
  const cmd = parsePetCommand(input ?? '', SURFACE);
  if ('error' in cmd) {
    return { kind: 'log', lines: [cmd.error, ...usageOf(SURFACE).split('\n')] };
  }
  return runtime.command(cmd);
};

export const PET_DESCRIPTION = `Your pets [${subcommandsOf(SURFACE)
  .map((sub) => sub.name)
  .join('|')}]`;

export const usageHint = (editorText: string): string | undefined => {
  const verb = /^\s*\/pet\s+(\S+)\s/.exec(editorText)?.[1]?.toLowerCase();
  const sub = subcommandsOf(SURFACE).find((s) => s.name === verb && s.args !== '');
  return sub && `/pet ${sub.name} ${sub.args}`;
};
