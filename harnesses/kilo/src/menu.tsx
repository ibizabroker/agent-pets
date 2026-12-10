import type { Subcommand } from '@agent-pets/core';
import type { TuiPluginApi } from '@kilocode/plugin/tui';
import { argStep, rootStep, waitForChoices } from './flow';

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

  const sleep = (ms: number) =>
    new Promise<void>((done) => setTimeout(done, ms));

  const ask = async (sub: Subcommand, words: readonly string[]) => {
    const next = (word: string) =>
      word === '' ? run(words) : ask(sub, [...words, word]);
    const known = words.length === 1 ? choicesFor(sub.name) : [];
    const waits =
      sub.name === 'adopt' && words.length === 1 && known.length === 0;
    if (waits) {
      ui.toast({ message: 'Loading the pet library...', variant: 'info' });
    }
    const choices = waits
      ? await waitForChoices(() => choicesFor(sub.name), sleep)
      : known;
    const step = argStep(sub, words, choices, waits);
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
      onSelect={(option) => void ask(option.value, [option.value.name])}
    />
  ));
};
