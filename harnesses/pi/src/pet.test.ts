import { describe, expect, test } from 'bun:test';
import { createPetRuntime, PET_DESCRIPTION, SURFACE } from '@agent-pets/core';
import { fakeIO } from '../../../packages/core/src/testkit';
import { completionsFor, registerPet } from './pet';

describe('completionsFor', () => {
  test('an empty prefix offers every subcommand with its help text', () => {
    const items = completionsFor('');
    expect(items?.map((i) => i.value)).toEqual([
      'spawn',
      'rename',
      'remove',
      'list',
      'ball',
      'hide',
      'show',
      'help',
    ]);
    expect(items?.[3]).toEqual({ value: 'list', label: 'list', description: 'Show your pets.' });
  });

  test('a partial prefix narrows the list', () => {
    expect(completionsFor('re')?.map((i) => i.value)).toEqual(['rename', 'remove']);
  });

  test('a finished subcommand offers nothing so Enter submits it', () => {
    expect(completionsFor('help')).toBeNull();
    expect(completionsFor('spawn')).toBeNull();
  });

  test('arguments after a space offer nothing', () => {
    expect(completionsFor('spawn cat')).toBeNull();
    expect(completionsFor('spawn ')).toBeNull();
  });

  test('an unknown prefix offers nothing', () => {
    expect(completionsFor('zzz')).toBeNull();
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
