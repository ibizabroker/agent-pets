import { subcommandsOf, usageOf, type Subcommand } from '@agent-pets/core';
import { SURFACE } from './surface';

export type Row = {
  readonly title: string;
  readonly value: Subcommand;
  readonly description: string;
};

export type ArgStep =
  | { readonly kind: 'run'; readonly words: readonly string[] }
  | {
      readonly kind: 'select';
      readonly title: string;
      readonly options: readonly { title: string; value: string }[];
    }
  | {
      readonly kind: 'prompt';
      readonly title: string;
      readonly placeholder: string;
    };

const argumentsOf = (sub: Subcommand): readonly string[] =>
  sub.args.match(/[<[][^>\]]*[>\]]/g) ?? [];

const addArgsFor = (kinds: readonly string[]): string =>
  (usageOf(SURFACE, kinds).split('\n')[0] ?? '').replace('/pet add ', '');

export const rootStep = (kinds: readonly string[]): { title: string; options: readonly Row[] } => ({
  title: '/pet',
  options: subcommandsOf(SURFACE)
    .map((sub) => (sub.name === 'add' ? { ...sub, args: addArgsFor(kinds) } : sub))
    .map((sub) => ({
      title: sub.args === '' ? sub.name : `${sub.name} ${sub.args}`,
      value: sub,
      description: sub.about,
    })),
});

export const argStep = (
  sub: Subcommand,
  words: readonly string[],
  choices: readonly string[],
  loading = false,
): ArgStep => {
  const arg = argumentsOf(sub)[words.length - 1];
  if (arg === undefined) {
    return { kind: 'run', words };
  }
  const title = `/pet ${words.join(' ')} ${arg}`;
  const optional = arg.startsWith('[');
  if (choices.length === 0) {
    return {
      kind: 'prompt',
      title,
      placeholder: loading
        ? 'the library list is still loading, type an id'
        : optional
          ? 'leave empty for random'
          : arg,
    };
  }
  const options = choices.map((choice) => ({ title: choice, value: choice }));
  return {
    kind: 'select',
    title,
    options: optional ? [{ title: 'random', value: '' }, ...options] : options,
  };
};

export const INDEX_WAIT_MS = 5000;
const POLL_MS = 250;

export const waitForChoices = async (
  choicesFor: () => readonly string[],
  sleep: (ms: number) => Promise<void>,
  limitMs = INDEX_WAIT_MS,
): Promise<readonly string[]> => {
  let choices = choicesFor();
  for (let waited = 0; choices.length === 0 && waited < limitMs; waited += POLL_MS) {
    await sleep(POLL_MS);
    choices = choicesFor();
  }
  return choices;
};

export type Screen =
  | {
      readonly kind: 'select';
      readonly title: string;
      readonly options: readonly { title: string; value: string; description?: string }[];
      readonly pick: (value: string) => void;
    }
  | {
      readonly kind: 'prompt';
      readonly title: string;
      readonly placeholder: string;
      readonly confirm: (value: string) => void;
      readonly cancel: () => void;
    };

export type MenuDeps = {
  readonly choicesFor: (verb: string) => readonly string[];
  readonly sleep: (ms: number) => Promise<void>;
  readonly pet: (input: string) => void;
  readonly notify: (message: string) => void;
  readonly show: (screen: Screen, onClose: () => void) => void;
  readonly clear: () => void;
};

export const createPetMenu = (deps: MenuDeps): { readonly open: () => void } => {
  let epoch = 0;
  let shown = 0;

  const present = (screen: Screen) => {
    const id = ++shown;
    deps.show(screen, () => {
      if (id === shown) {
        epoch += 1;
      }
    });
  };

  const run = (words: readonly string[]) => {
    deps.clear();
    deps.pet(words.join(' '));
  };

  const ask = async (sub: Subcommand, words: readonly string[]) => {
    const ticket = ++epoch;
    const next = (word: string) => (word === '' ? run(words) : ask(sub, [...words, word]));
    const known = words.length === 1 ? deps.choicesFor(sub.name) : [];
    const waits = sub.name === 'adopt' && words.length === 1 && known.length === 0;
    if (waits) {
      deps.notify('Loading the pet library...');
    }
    const choices = waits
      ? await waitForChoices(() => deps.choicesFor(sub.name), deps.sleep)
      : known;
    if (ticket !== epoch) {
      return;
    }
    const step = argStep(sub, words, choices, waits);
    if (step.kind === 'run') {
      run(step.words);
    } else if (step.kind === 'prompt') {
      present({
        kind: 'prompt',
        title: step.title,
        placeholder: step.placeholder,
        confirm: (value) => void next(value.trim()),
        cancel: deps.clear,
      });
    } else {
      present({
        kind: 'select',
        title: step.title,
        options: step.options,
        pick: (value) => void next(value),
      });
    }
  };

  const open = () => {
    deps.choicesFor('adopt');
    const root = rootStep(deps.choicesFor('add'));
    present({
      kind: 'select',
      title: root.title,
      options: root.options.map((row) => ({
        title: row.title,
        value: row.value.name,
        description: row.description,
      })),
      pick: (name) => {
        const sub = root.options.find((row) => row.value.name === name)?.value;
        if (sub !== undefined) {
          void ask(sub, [sub.name]);
        }
      },
    });
  };

  return { open };
};
