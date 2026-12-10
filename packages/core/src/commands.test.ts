import { describe, expect, test } from 'bun:test';
import { helpOf, parsePetCommand, subcommandsOf, usageOf } from './commands';

describe('parsePetCommand', () => {
  test('empty and help show help', () => {
    expect(parsePetCommand('')).toEqual({ type: 'help' });
    expect(parsePetCommand('  help ')).toEqual({ type: 'help' });
  });

  test('add carries the lower-cased word and leaves the shelf to resolve it', () => {
    for (const [word, what] of [
      ['cat', 'cat'],
      ['CAT', 'cat'],
      ['fox', 'fox'],
      ['Cat-2', 'cat-2'],
    ] as const) {
      expect(parsePetCommand(`add ${word}`)).toEqual({ type: 'add', what, name: null });
    }
  });

  test('bare add asks for a random kind', () => {
    expect(parsePetCommand('add')).toEqual({ type: 'add', what: null, name: null });
    expect(parsePetCommand('add  ')).toEqual({ type: 'add', what: null, name: null });
  });

  test('add takes an optional name, spaces allowed', () => {
    expect(parsePetCommand('add duck Quackers')).toEqual({
      type: 'add',
      what: 'duck',
      name: 'Quackers',
    });
    expect(parsePetCommand('add duck Sir  Quacks')).toEqual({
      type: 'add',
      what: 'duck',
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
    const surface = { forceImage: false, adopt: false };
    for (const args of ['force-image', 'force-image on']) {
      expect(parsePetCommand(args, surface)).toEqual({ error: 'Unknown command "force-image".' });
    }
    expect(parsePetCommand('ball', surface)).toEqual({ type: 'ball' });
  });

  test('bad input returns an error', () => {
    expect('error' in (parsePetCommand('rename Mo') as object)).toBe(true);
    expect('error' in (parsePetCommand('remove') as object)).toBe(true);
    expect('error' in (parsePetCommand('dance') as object)).toBe(true);
    expect('error' in (parsePetCommand('add cat ' + 'x'.repeat(40)) as object)).toBe(true);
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

describe.each([
  { forceImage: true, adopt: false },
  { forceImage: false, adopt: false },
])('help with %o', (surface) => {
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

describe('help and usage with many adopted ids', () => {
  const kinds = [
    'cat',
    'duck',
    'crab',
    'dog',
    ...Array.from({ length: 12 }, (_, i) => `cat-${i + 12}`),
  ];
  const surface = { forceImage: false, adopt: true };

  test('keep every row narrow and still list every kind', () => {
    const help = helpOf(surface, kinds);
    const usage = usageOf(surface, kinds).split('\n');
    for (const line of [...help, ...usage]) {
      expect(line.length).toBeLessThanOrEqual(90);
    }
    for (const lines of [help, usage]) {
      const text = lines.join('\n');
      for (const kind of kinds) {
        expect(text).toContain(kind);
      }
    }
  });

  test('keep help within 80 columns once any id is adopted, and the starters inline', () => {
    const widest = (lines: readonly string[]) => Math.max(...lines.map((line) => line.length));
    const kindsWith = (count: number) => [
      'cat',
      'duck',
      'crab',
      'dog',
      ...Array.from({ length: count }, (_, i) => `cat-${i + 12}`),
    ];
    expect(helpOf(surface, kindsWith(0)).find((line) => line.startsWith('/pet add'))).toContain(
      '[cat|duck|crab|dog]',
    );
    for (const count of [1, 2, 3, 12]) {
      const help = helpOf(surface, kindsWith(count));
      expect(widest(help)).toBeLessThanOrEqual(80);
      expect(help.find((line) => line.startsWith('/pet add'))).toContain('[kind]');
    }
  });

  test('align the other rows to the widest of them, not to the kinds', () => {
    const rename = helpOf(surface, kinds).find((line) => line.startsWith('/pet rename'));
    expect(rename?.indexOf('Give')).toBe('/pet rename <name> <new name>'.length + 3);
  });
});

describe('subcommandsOf', () => {
  test('names every verb once, each with its help text, and offers help last', () => {
    const subs = subcommandsOf({ forceImage: false, adopt: false });
    expect(subs.map((s) => s.name)).toEqual([
      'add',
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
      subcommandsOf({ forceImage: true, adopt: false }).map((s) => [s.name, s.args]),
    );
    expect(args).toMatchObject({
      add: '[cat|duck|crab|dog] [name]',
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
    expect(subcommandsOf({ forceImage: true, adopt: false }).map((s) => s.name)).toContain(
      'force-image',
    );
    expect(subcommandsOf({ forceImage: false, adopt: false }).map((s) => s.name)).not.toContain(
      'force-image',
    );
  });
});
