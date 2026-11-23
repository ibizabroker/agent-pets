import {
  parsePetCommand,
  usageOf,
  type CommandSurface,
  type PetRuntime,
  type Reply,
} from '@agent-pets/core';

export const SURFACE: CommandSurface = { forceImage: false };

export const runPet = async (runtime: PetRuntime, input: string | undefined): Promise<Reply> => {
  const cmd = parsePetCommand(input ?? '', SURFACE);
  if ('error' in cmd) {
    return { kind: 'log', lines: [cmd.error, ...usageOf(SURFACE).split('\n')] };
  }
  return runtime.command(cmd);
};
