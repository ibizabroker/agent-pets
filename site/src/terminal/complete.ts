import { subcommandsOf, SITE_SURFACE } from '@agent-pets/core';

export type Completion = {
  readonly value: string;
  readonly label: string;
  readonly about: string;
};

const SUBCOMMANDS = subcommandsOf(SITE_SURFACE);
const PET = '/pet';
const PET_DESCRIPTION = `Your pets [${SUBCOMMANDS.map((sub) => sub.name).join('|')}]`;

const takesMore = (verb: string) =>
  (SUBCOMMANDS.find((sub) => sub.name === verb)?.args.split(' ').length ?? 0) > 1;

const unlessFinished = <T>(
  typed: string,
  options: readonly T[],
  word: (option: T) => string,
  completion: (option: T) => Completion,
): readonly Completion[] => {
  const lower = typed.toLowerCase();
  if (options.some((option) => word(option).toLowerCase() === lower)) {
    return [];
  }
  return options.filter((option) => word(option).toLowerCase().startsWith(lower)).map(completion);
};

export const completionsFor = (
  text: string,
  choices: (verb: string) => readonly string[],
): readonly Completion[] => {
  if (text.startsWith('/') && PET.startsWith(text.toLowerCase())) {
    return [{ value: `${PET} `, label: PET, about: PET_DESCRIPTION }];
  }
  if (!text.toLowerCase().startsWith(`${PET} `)) {
    return [];
  }
  const [verb = '', ...rest] = text.slice(PET.length + 1).split(' ');
  if (rest.length === 0) {
    return unlessFinished(
      verb,
      SUBCOMMANDS,
      (sub) => sub.name,
      (sub) => ({
        value: `${PET} ${sub.name}${sub.args === '' ? '' : ' '}`,
        label: sub.args === '' ? sub.name : `${sub.name} ${sub.args}`,
        about: sub.about,
      }),
    );
  }
  if (rest.length > 1) {
    return [];
  }
  const name = verb.toLowerCase();
  return unlessFinished(
    rest[0] ?? '',
    choices(name),
    (word) => word,
    (word) => ({
      value: `${PET} ${name} ${word}${takesMore(name) ? ' ' : ''}`,
      label: word,
      about: '',
    }),
  );
};

export const usageFor = (editorText: string): string | undefined => {
  const verb = /^\s*\/pet\s+(\S+)\s/.exec(editorText)?.[1]?.toLowerCase();
  const sub = SUBCOMMANDS.find((s) => s.name === verb && s.args !== '');
  return sub && `/pet ${sub.name} ${sub.args}`;
};
