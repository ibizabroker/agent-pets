import { describe, expect, test } from 'bun:test';
import { createPetRuntime } from './runtime';
import { fakeIO } from './testkit';
import { SURFACE } from './commands';
import { petDescription, runPet, usageHint as hintOn } from './pet';

const runtime = () => createPetRuntime(fakeIO().io, SURFACE);

describe('runPet', () => {
  test('no input from the palette shows help without force-image', async () => {
    const reply = await runPet(runtime(), undefined);
    expect(reply.kind).toBe('log');
    expect(reply.lines.join('\n')).toContain('/pet add');
    expect(reply.lines.join('\n')).not.toContain('force-image');
  });

  test('force-image is an error that does not offer it', async () => {
    const reply = await runPet(runtime(), 'force-image on');
    expect(reply.kind).toBe('log');
    expect(reply.lines[0]).toBe('Unknown command "force-image".');
    expect(reply.lines.join('\n')).not.toContain('/pet force-image');
  });

  test('add answers with a toast and list shows the new pet', async () => {
    const pets = runtime();
    const added = await runPet(pets, 'add duck Quackers');
    expect(added.kind).toBe('toast');
    const listed = await runPet(pets, 'list');
    expect(listed.kind).toBe('log');
    expect(listed.lines.join('\n')).toContain('Quackers');
  });
});

const COMMAND_LIST_DESCRIPTION_COLUMNS = 57;
const usageHint = (text: string) => hintOn(text, SURFACE);

describe('petDescription', () => {
  test('lists every subcommand in brackets, like /goal and /review, without force-image', () => {
    expect(petDescription(SURFACE)).toBe('Your pets [add|rename|remove|list|ball|hide|show|help]');
  });

  test('fits whole in the description column of OpenCode command list', () => {
    expect(petDescription(SURFACE).length).toBeLessThanOrEqual(COMMAND_LIST_DESCRIPTION_COLUMNS);
  });
});

describe('usageHint', () => {
  test('once a subcommand is typed, it shows what that subcommand takes', () => {
    expect(usageHint('/pet add ')).toBe('/pet add [cat|duck|crab|dog] [name]');
    expect(usageHint('/pet add cat Bis')).toBe('/pet add [cat|duck|crab|dog] [name]');
    expect(usageHint('/pet RENAME Bo')).toBe('/pet rename <name> <new name>');
    expect(usageHint('/pet remove ')).toBe('/pet remove <name>');
  });

  test('nothing while the subcommand menu is open, for subcommands with no arguments, or for other text', () => {
    expect(usageHint('/pet add')).toBeUndefined();
    expect(usageHint('/pet list ')).toBeUndefined();
    expect(usageHint('/pet dance ')).toBeUndefined();
    expect(usageHint('/petx add ')).toBeUndefined();
    expect(usageHint('tell me about /pet add ')).toBeUndefined();
  });
});
