import type { Subcommand } from '@agent-pets/core';
import type { TuiPluginApi } from '@kilocode/plugin/tui';
import { argStep, rootStep } from './flow';

export const openPetMenu = (
  ui: TuiPluginApi['ui'],
  choicesFor: (verb: string) => readonly string[],
  pet: (input: string) => void,
): void => {
  choicesFor('adopt');
  const run = (words: readonly string[]) => {
    ui.dialog.clear();
    pet(words.join(' '));
  };

  const ask = (sub: Subcommand, words: readonly string[]) => {
    const next = (word: string) =>
      word === '' ? run(words) : ask(sub, [...words, word]);
    const step = argStep(
      sub,
      words,
      words.length === 1 ? choicesFor(sub.name) : [],
    );
    if (step.kind === 'run') {
      run(step.words);
    } else if (step.kind === 'prompt') {
      ui.dialog.replace(() => (
        <ui.DialogPrompt
          title={step.title}
          placeholder={step.placeholder}
          onConfirm={(value) => next(value.trim())}
          onCancel={() => ui.dialog.clear()}
        />
      ));
    } else {
      ui.dialog.replace(() => (
        <ui.DialogSelect
          title={step.title}
          options={[...step.options]}
          onSelect={(option) => next(option.value)}
        />
      ));
    }
  };

  const root = rootStep(choicesFor('add'));
  ui.dialog.replace(() => (
    <ui.DialogSelect
      title={root.title}
      options={[...root.options]}
      onSelect={(option) => ask(option.value, [option.value.name])}
    />
  ));
};
