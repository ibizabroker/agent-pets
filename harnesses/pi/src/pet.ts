import {
  petDescription,
  runPet,
  subcommandsOf,
  usageHint,
  type PetRuntime,
} from '@agent-pets/core';
import type { ExtensionAPI, ExtensionUIContext } from '@earendil-works/pi-coding-agent';
import { truncateToWidth, type AutocompleteItem } from '@earendil-works/pi-tui';
import { SURFACE } from './surface';

const SUBCOMMANDS = subcommandsOf(SURFACE);

const offerUnlessFinished = <T>(
  typed: string,
  options: readonly T[],
  word: (option: T) => string,
  item: (option: T) => AutocompleteItem,
): AutocompleteItem[] | null => {
  const lower = typed.toLowerCase();
  if (options.some((o) => word(o).toLowerCase() === lower)) {
    return null;
  }
  const items = options.filter((o) => word(o).toLowerCase().startsWith(lower)).map(item);
  return items.length === 0 ? null : items;
};

export const completionsFor = (
  prefix: string,
  choices: (verb: string) => readonly string[],
): AutocompleteItem[] | null => {
  const [verb = '', ...rest] = prefix.split(' ');
  if (rest.length === 0) {
    return offerUnlessFinished(
      verb,
      SUBCOMMANDS,
      (sub) => sub.name,
      (sub) => ({
        value: sub.name,
        label: sub.args === '' ? sub.name : `${sub.name} ${sub.args}`,
        description: sub.about,
      }),
    );
  }
  if (rest.length > 1) {
    return null;
  }
  return offerUnlessFinished(
    rest[0]!,
    choices(verb),
    (word) => word,
    (word) => ({ value: `${verb} ${word}`, label: word }),
  );
};

export const registerPet = (
  pi: Pick<ExtensionAPI, 'registerCommand'>,
  current: () => PetRuntime | undefined,
): void => {
  pi.registerCommand('pet', {
    description: petDescription(SURFACE),
    getArgumentCompletions: (prefix) =>
      completionsFor(prefix, (verb) => current()?.choices(verb) ?? []),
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

export const showUsageHints = (
  ui: Pick<ExtensionUIContext, 'setWidget' | 'getEditorText'>,
): void => {
  ui.setWidget(
    'agent-pets-usage',
    (_tui, theme) => ({
      render: (width: number) => {
        const hint = usageHint(ui.getEditorText(), SURFACE);
        return hint === undefined ? [] : [truncateToWidth(` ${theme.fg('dim', hint)}`, width)];
      },
      invalidate: () => {},
    }),
    { placement: 'belowEditor' },
  );
};
