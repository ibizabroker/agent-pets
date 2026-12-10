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
