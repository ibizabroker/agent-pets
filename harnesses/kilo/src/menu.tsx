import {
  firstArgumentChoices,
  subcommandsOf,
  SURFACE,
  type Subcommand,
} from '@agent-pets/core';
import type { TuiPluginApi } from '@kilocode/plugin/tui';

const argumentsOf = (sub: Subcommand): readonly string[] =>
  sub.args.match(/[<[][^>\]]*[>\]]/g) ?? [];

export const openPetMenu = (
  ui: TuiPluginApi['ui'],
  pets: () => readonly string[],
  pet: (input: string) => void,
): void => {
  const run = (words: readonly string[]) => {
    ui.dialog.clear();
    pet(words.join(' '));
  };

  const ask = (sub: Subcommand, words: readonly string[]) => {
    const wanted = argumentsOf(sub);
    const arg = wanted[words.length - 1];
    if (arg === undefined) {
      run(words);
      return;
    }
    const title = `/pet ${words.join(' ')} ${arg}`;
    const next = (word: string) =>
      word === '' ? run(words) : ask(sub, [...words, word]);
    const choices =
      words.length === 1 ? firstArgumentChoices(sub.name, pets()) : [];
    if (choices.length === 0) {
      ui.dialog.replace(() => (
        <ui.DialogPrompt
          title={title}
          placeholder={arg.startsWith('[') ? 'leave empty for random' : arg}
          onConfirm={(value) => next(value.trim())}
          onCancel={() => ui.dialog.clear()}
        />
      ));
      return;
    }
    const options = choices.map((choice) => ({ title: choice, value: choice }));
    ui.dialog.replace(() => (
      <ui.DialogSelect
        title={title}
        options={
          arg.startsWith('[')
            ? [{ title: 'random', value: '' }, ...options]
            : options
        }
        onSelect={(option) => next(option.value)}
      />
    ));
  };

  ui.dialog.replace(() => (
    <ui.DialogSelect
      title="/pet"
      options={subcommandsOf(SURFACE).map((sub) => ({
        title: sub.args === '' ? sub.name : `${sub.name} ${sub.args}`,
        value: sub,
        description: sub.about,
      }))}
      onSelect={(option) => ask(option.value, [option.value.name])}
    />
  ));
};
