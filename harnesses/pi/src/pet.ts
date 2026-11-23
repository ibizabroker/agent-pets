import { PET_DESCRIPTION, runPet, subcommandsOf, SURFACE, type PetRuntime } from '@agent-pets/core';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import type { AutocompleteItem } from '@earendil-works/pi-tui';

const SUBCOMMANDS = subcommandsOf(SURFACE);

export const completionsFor = (prefix: string): AutocompleteItem[] | null => {
  if (prefix.includes(' ') || SUBCOMMANDS.some((sub) => sub.name === prefix)) {
    return null;
  }
  const items = SUBCOMMANDS.filter((sub) => sub.name.startsWith(prefix)).map((sub) => ({
    value: sub.name,
    label: sub.name,
    description: sub.about,
  }));
  return items.length === 0 ? null : items;
};

export const registerPet = (
  pi: Pick<ExtensionAPI, 'registerCommand'>,
  current: () => PetRuntime | undefined,
): void => {
  pi.registerCommand('pet', {
    description: PET_DESCRIPTION,
    getArgumentCompletions: completionsFor,
    handler: async (args, ctx) => {
      const runtime = current();
      if (!runtime) {
        ctx.ui.notify('Pets only live in the Pi terminal UI.', 'warning');
        return;
      }
      const reply = await runPet(runtime, args);
      ctx.ui.notify(reply.lines.join('\n'), 'info');
    },
  });
};
