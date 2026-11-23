import { describe, expect, test } from 'bun:test';
import { createPetRuntime, PET_DESCRIPTION, SURFACE } from '@agent-pets/core';
import { fakeIO } from '../../../packages/core/src/testkit';
import { completionsFor, registerPet, showUsageHints, usageHint } from './pet';

describe('completionsFor', () => {
  const pets = ['Biscuit', 'Bo', 'Momo'];

  test('an empty prefix offers every subcommand with its arguments and help text', () => {
    const items = completionsFor('', pets);
    expect(items?.map((i) => i.label)).toEqual([
      'spawn [cat|duck|crab] [name]',
      'rename <name> <new name>',
      'remove <name>',
      'list',
      'ball',
      'hide',
      'show',
      'help',
    ]);
    expect(items?.[0]).toEqual({
      value: 'spawn',
      label: 'spawn [cat|duck|crab] [name]',
      description: 'Add a pet. Kind and name are random if left out.',
    });
  });

  test('a partial subcommand narrows the list', () => {
    expect(completionsFor('re', pets)?.map((i) => i.value)).toEqual(['rename', 'remove']);
  });

  test('a finished word offers nothing so Enter submits it', () => {
    expect(completionsFor('help', pets)).toBeNull();
    expect(completionsFor('spawn', pets)).toBeNull();
    expect(completionsFor('spawn cat', pets)).toBeNull();
    expect(completionsFor('spawn CRAB', pets)).toBeNull();
    expect(completionsFor('remove momo', pets)).toBeNull();
    expect(completionsFor('rename Bo', pets)).toBeNull();
  });

  test('a partial kind after spawn offers the kinds it could be', () => {
    expect(completionsFor('spawn c', pets)).toEqual([
      { value: 'spawn cat', label: 'cat' },
      { value: 'spawn crab', label: 'crab' },
    ]);
  });

  test('a partial name after rename or remove offers the pets it could be', () => {
    expect(completionsFor('rename b', pets)?.map((i) => i.value)).toEqual([
      'rename Biscuit',
      'rename Bo',
    ]);
    expect(completionsFor('remove M', pets)?.map((i) => i.value)).toEqual(['remove Momo']);
  });

  test('later arguments and argument-free subcommands offer nothing', () => {
    expect(completionsFor('spawn cat B', pets)).toBeNull();
    expect(completionsFor('rename Momo M', pets)).toBeNull();
    expect(completionsFor('list l', pets)).toBeNull();
  });

  test('an unknown prefix offers nothing', () => {
    expect(completionsFor('zzz', pets)).toBeNull();
    expect(completionsFor('spawn dog', pets)).toBeNull();
  });
});

const register = (runtime: ReturnType<typeof createPetRuntime> | undefined) => {
  let command: Parameters<Parameters<typeof registerPet>[0]['registerCommand']>[1] | undefined;
  registerPet({ registerCommand: (_name, options) => void (command = options) }, () => runtime);
  const notes: [string, string][] = [];
  const ctx = { ui: { notify: (m: string, t: string) => void notes.push([m, t]) } };
  const run = (args: string) => command!.handler(args, ctx as never);
  return { command: command!, notes, run };
};

describe('registerPet', () => {
  test('the description lists the subcommands in brackets', () => {
    expect(register(undefined).command.description).toBe(PET_DESCRIPTION);
  });

  test('replies go to the screen as info and never to the model', async () => {
    const { run, notes } = register(createPetRuntime(fakeIO().io, SURFACE));
    await run('spawn duck Quackers');
    await run('list');
    expect(notes.map(([, type]) => type)).toEqual(['info', 'info']);
    expect(notes[1]?.[0]).toContain('Quackers');
  });

  test('name completions come from the pets on the strip', async () => {
    const { command, run } = register(createPetRuntime(fakeIO().io, SURFACE));
    await run('spawn duck Quackers');
    expect(await command.getArgumentCompletions!('remove Qu')).toEqual([
      { value: 'remove Quackers', label: 'Quackers' },
    ]);
  });

  test('a bad command shows the error then the usage', async () => {
    const { run, notes } = register(createPetRuntime(fakeIO().io, SURFACE));
    await run('dance');
    expect(notes[0]?.[0]).toStartWith('Unknown command "dance".\n/pet spawn');
  });

  test('without a runtime it says where pets live instead of failing', async () => {
    const { run, notes } = register(undefined);
    await run('list');
    expect(notes).toEqual([['Pets only live in the Pi terminal UI.', 'warning']]);
  });
});

describe('usageHint', () => {
  test('once a subcommand is typed, it shows what that subcommand takes', () => {
    expect(usageHint('/pet spawn ')).toBe('/pet spawn [cat|duck|crab] [name]');
    expect(usageHint('/pet spawn cat Bis')).toBe('/pet spawn [cat|duck|crab] [name]');
    expect(usageHint('/pet RENAME Bo')).toBe('/pet rename <name> <new name>');
    expect(usageHint('/pet remove ')).toBe('/pet remove <name>');
  });

  test('nothing while the subcommand menu is open, for subcommands with no arguments, or for other text', () => {
    expect(usageHint('/pet spawn')).toBeUndefined();
    expect(usageHint('/pet list ')).toBeUndefined();
    expect(usageHint('/pet dance ')).toBeUndefined();
    expect(usageHint('/petx spawn ')).toBeUndefined();
    expect(usageHint('tell me about /pet spawn ')).toBeUndefined();
  });
});

describe('showUsageHints', () => {
  test('a dim row under the editor follows what is typed, and takes no room otherwise', () => {
    let text = '';
    let row: { render: (width: number) => string[] } | undefined;
    let placement: string | undefined;
    const theme = { fg: (_color: string, s: string) => `<${s}>` };
    showUsageHints({
      getEditorText: () => text,
      setWidget: ((
        _key: string,
        factory: (tui: unknown, t: unknown) => typeof row,
        options?: { placement?: string },
      ) => {
        row = factory(undefined, theme);
        placement = options?.placement;
      }) as never,
    });
    expect(placement).toBe('belowEditor');
    expect(row!.render(80)).toEqual([]);
    text = '/pet remove ';
    expect(row!.render(80)).toEqual([' </pet remove <name>>']);
    text = '';
    expect(row!.render(80)).toEqual([]);
  });
});
