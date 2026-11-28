import { describe, expect, test } from 'bun:test';
import { firstArgumentChoices, helpOf, parsePetCommand, subcommandsOf, usageOf } from './commands';

describe('parsePetCommand', () => {
  test('empty and help show help', () => {
    expect(parsePetCommand('')).toEqual({ type: 'help' });
    expect(parsePetCommand('  help ')).toEqual({ type: 'help' });
  });

  test('spawn takes cat, duck, crab or dog in any case and nothing else', () => {
    for (const [word, kind] of [
      ['cat', 'cat'],
      ['duck', 'duck'],
      ['crab', 'crab'],
      ['dog', 'dog'],
      ['CAT', 'cat'],
    ] as const) {
      expect(parsePetCommand(`spawn ${word}`)).toEqual({ type: 'spawn', kind, name: null });
    }
    for (const word of ['fox', 'kitten', 'bird']) {
      expect('error' in (parsePetCommand(`spawn ${word}`) as object)).toBe(true);
    }
  });

  test('bare spawn asks for a random kind', () => {
    expect(parsePetCommand('spawn')).toEqual({ type: 'spawn', kind: null, name: null });
    expect(parsePetCommand('spawn  ')).toEqual({ type: 'spawn', kind: null, name: null });
  });

  test('spawn takes an optional name, spaces allowed', () => {
    expect(parsePetCommand('spawn duck Quackers')).toEqual({
      type: 'spawn',
      kind: 'duck',
      name: 'Quackers',
    });
    expect(parsePetCommand('spawn duck Sir  Quacks')).toEqual({
      type: 'spawn',
      kind: 'duck',
      name: 'Sir Quacks',
    });
  });

  test('force-image defaults to on and takes on or off', () => {
    expect(parsePetCommand('force-image')).toEqual({ type: 'force-image', enabled: true });
    expect(parsePetCommand('force-image on')).toEqual({ type: 'force-image', enabled: true });
    expect(parsePetCommand('Force-Image OFF')).toEqual({ type: 'force-image', enabled: false });
    expect('error' in (parsePetCommand('force-image maybe') as object)).toBe(true);
  });

  test('force-image is unknown on a surface that does not offer it', () => {
    const surface = { forceImage: false };
    for (const args of ['force-image', 'force-image on']) {
      expect(parsePetCommand(args, surface)).toEqual({ error: 'Unknown command "force-image".' });
    }
    expect(parsePetCommand('ball', surface)).toEqual({ type: 'ball' });
  });

  test('bad input returns an error', () => {
    expect('error' in (parsePetCommand('spawn fox') as object)).toBe(true);
    expect('error' in (parsePetCommand('rename Mo') as object)).toBe(true);
    expect('error' in (parsePetCommand('remove') as object)).toBe(true);
    expect('error' in (parsePetCommand('dance') as object)).toBe(true);
    expect('error' in (parsePetCommand('spawn cat ' + 'x'.repeat(40)) as object)).toBe(true);
  });

  test('rename, remove and the simple verbs', () => {
    expect(parsePetCommand('rename Mo Mo Mo')).toEqual({
      type: 'rename',
      name: 'Mo',
      newName: 'Mo Mo',
    });
    expect(parsePetCommand('remove Mo')).toEqual({ type: 'remove', name: 'Mo' });
    for (const t of ['list', 'ball', 'hide', 'show'] as const) {
      expect(parsePetCommand(t)).toEqual({ type: t });
    }
  });
});

describe.each([{ forceImage: true }, { forceImage: false }])('help with %o', (surface) => {
  const usages = usageOf(surface).split('\n');
  const [header, ...rows] = helpOf(surface);
  test('lists every usage line with a description, aligned', () => {
    expect(header).toBe('Pet commands:');
    expect(rows.length).toBe(usages.length);
    const width = Math.max(...usages.map((u) => u.length));
    rows.forEach((line, i) => {
      expect(line.startsWith(usages[i]!)).toBe(true);
      expect(line.slice(width).trim().length).toBeGreaterThan(0);
    });
  });

  test('offers force-image only when the harness has it', () => {
    expect(usages.some((u) => u.includes('force-image'))).toBe(surface.forceImage);
    expect(rows.join('\n').includes('force-image')).toBe(surface.forceImage);
  });
});

describe('subcommandsOf', () => {
  test('names every verb once, each with its help text, and offers help last', () => {
    const subs = subcommandsOf({ forceImage: false });
    expect(subs.map((s) => s.name)).toEqual([
      'spawn',
      'rename',
      'remove',
      'list',
      'ball',
      'hide',
      'show',
      'help',
    ]);
    expect(subs[0]?.about).toBe('Add a pet. Kind and name are random if left out.');
    expect(subs[5]?.about).toBe(subs[6]?.about);
  });

  test("carries each verb's arguments from its usage line", () => {
    const args = Object.fromEntries(
      subcommandsOf({ forceImage: true }).map((s) => [s.name, s.args]),
    );
    expect(args).toMatchObject({
      spawn: '[cat|duck|crab|dog] [name]',
      rename: '<name> <new name>',
      remove: '<name>',
      list: '',
      hide: '',
      show: '',
      'force-image': '[on|off]',
      help: '',
    });
  });

  test('force-image appears only where the surface offers it', () => {
    expect(subcommandsOf({ forceImage: true }).map((s) => s.name)).toContain('force-image');
    expect(subcommandsOf({ forceImage: false }).map((s) => s.name)).not.toContain('force-image');
  });
});

describe('firstArgumentChoices', () => {
  test('spawn offers the kinds, rename and remove offer the pets, in any case', () => {
    const pets = ['Momo', 'Bo'];
    expect(firstArgumentChoices('spawn', pets)).toEqual(['cat', 'duck', 'crab', 'dog']);
    expect(firstArgumentChoices('Rename', pets)).toEqual(pets);
    expect(firstArgumentChoices('remove', pets)).toEqual(pets);
  });

  test('verbs without a value to pick offer nothing', () => {
    for (const verb of ['list', 'ball', 'hide', 'show', 'help', 'force-image', 'dance']) {
      expect(firstArgumentChoices(verb, ['Momo'])).toEqual([]);
    }
  });
});
