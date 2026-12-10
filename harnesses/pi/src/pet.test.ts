import { describe, expect, test } from 'bun:test';
import { createPetRuntime, petDescription } from '@agent-pets/core';
import { SURFACE } from './surface';
import { fakeIO } from '../../../packages/core/src/testkit';
import { completionsFor, registerPet, showUsageHints } from './pet';

describe('completionsFor', () => {
  const pets = (verb: string): string[] => {
    switch (verb) {
      case 'add':
        return ['cat', 'duck', 'crab', 'dog'];
      case 'adopt':
        return ['cat-2', 'cat-3'];
      case 'rename':
      case 'remove':
        return ['Biscuit', 'Bo', 'Momo'];
      default:
        return [];
    }
  };

  test('an empty prefix offers every subcommand with its arguments and help text', () => {
    const items = completionsFor('', pets);
    expect(items?.map((i) => i.label)).toEqual([
      'add [cat|duck|crab|dog] [name]',
      'adopt <id>',
      'unadopt <id>',
      'rename <name> <new name>',
      'remove <name>',
      'list',
      'ball',
      'hide',
      'show',
      'help',
    ]);
    expect(items?.[0]).toEqual({
      value: 'add',
      label: 'add [cat|duck|crab|dog] [name]',
      description: 'Add a pet. Kind and name are random if left out.',
    });
  });

  test('adopt offers the library ids once a space follows it', () => {
    expect(completionsFor('adopt cat-', pets)?.map((i) => i.value)).toEqual([
      'adopt cat-2',
      'adopt cat-3',
    ]);
  });

  test('a partial subcommand narrows the list', () => {
    expect(completionsFor('re', pets)?.map((i) => i.value)).toEqual(['rename', 'remove']);
  });

  test('a finished word offers nothing so Enter submits it', () => {
    expect(completionsFor('help', pets)).toBeNull();
    expect(completionsFor('add', pets)).toBeNull();
    expect(completionsFor('add cat', pets)).toBeNull();
    expect(completionsFor('add CRAB', pets)).toBeNull();
    expect(completionsFor('remove momo', pets)).toBeNull();
    expect(completionsFor('rename Bo', pets)).toBeNull();
  });

  test('a partial kind after add offers the kinds it could be', () => {
    expect(completionsFor('add c', pets)).toEqual([
      { value: 'add cat', label: 'cat' },
      { value: 'add crab', label: 'crab' },
    ]);
    expect(completionsFor('add d', pets)).toEqual([
      { value: 'add duck', label: 'duck' },
      { value: 'add dog', label: 'dog' },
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
    expect(completionsFor('add cat B', pets)).toBeNull();
    expect(completionsFor('rename Momo M', pets)).toBeNull();
    expect(completionsFor('list l', pets)).toBeNull();
  });

  test('an unknown prefix offers nothing', () => {
    expect(completionsFor('zzz', pets)).toBeNull();
    expect(completionsFor('add fox', pets)).toBeNull();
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
    expect(register(undefined).command.description).toBe(petDescription(SURFACE));
  });

  test('replies go to the screen as info and never to the model', async () => {
    const { run, notes } = register(createPetRuntime(fakeIO().io, SURFACE));
    await run('add duck Quackers');
    await run('list');
    expect(notes.map(([, type]) => type)).toEqual(['info', 'info']);
    expect(notes[1]?.[0]).toContain('Quackers');
  });

  test('name completions come from the pets on the strip', async () => {
    const { command, run } = register(createPetRuntime(fakeIO().io, SURFACE));
    await run('add duck Quackers');
    expect(await command.getArgumentCompletions!('remove Qu')).toEqual([
      { value: 'remove Quackers', label: 'Quackers' },
    ]);
  });

  test('a bad command shows the error then the usage', async () => {
    const { run, notes } = register(createPetRuntime(fakeIO().io, SURFACE));
    await run('dance');
    expect(notes[0]?.[0]).toStartWith('Unknown command "dance".\n/pet add');
  });

  test('without a runtime it says where pets live instead of failing', async () => {
    const { run, notes } = register(undefined);
    await run('list');
    expect(notes).toEqual([['Pets only live in the Pi terminal UI.', 'warning']]);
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
