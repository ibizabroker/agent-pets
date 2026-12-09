import { describe, expect, test } from 'bun:test';
import { CLAUDE_CODE_SURFACE as SURFACE, SITE_SURFACE, usageOf } from './commands';
import { parseRoster, serializeRoster } from './roster';
import { createPetRuntime, TICK_MS, type PetRuntime, type RuntimeIO } from './runtime';
import { IDLE_MS } from './types';
import { fakeIO, roster } from './testkit';

const ROSTER = '/home/.agent-pets/pets.json';
const mo = serializeRoster(roster(['a', 'cat', 'Mo']));

const tickTimes = async (runtime: PetRuntime, n: number) => {
  for (let i = 0; i < n; i++) {
    await runtime.tick();
  }
};

const shownIds = (runtime: PetRuntime) => [...runtime.plan().placements.keys()];
const ballShown = (runtime: PetRuntime) =>
  runtime.plan().groups.some((g) => g.items.some((i) => i.id === 'ball'));

describe('roster sync', () => {
  test('the first run writes a roster with one random pet and shows it', async () => {
    const { io, contents } = fakeIO();
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    const written = parseRoster(JSON.parse(contents.get(ROSTER) ?? 'null'));
    expect(written.pets).toHaveLength(1);
    expect(shownIds(runtime)).toEqual([written.pets[0]?.id as string]);
  });

  test('an existing roster is shown and left alone', async () => {
    const { io, contents } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    expect(contents.get(ROSTER)).toBe(mo);
    expect(shownIds(runtime)).toEqual(['a']);
  });

  test('a library pet on the roster is kept across commands and is not drawn', async () => {
    const frog = { id: 'f1', kind: 'frog-1', name: 'Pip' };
    const file = JSON.stringify({ version: 1, hidden: false, pets: [frog] });
    const { io, contents } = fakeIO({ [ROSTER]: file });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    expect(shownIds(runtime)).toEqual([]);
    await runtime.command({ type: 'add', what: 'cat', name: 'Mo' });
    await runtime.command({ type: 'rename', name: 'Mo', newName: 'Moo' });
    await runtime.command({ type: 'remove', name: 'Moo' });
    expect(JSON.parse(contents.get(ROSTER) ?? 'null').pets).toEqual([frog]);
    expect(shownIds(runtime)).toEqual([]);
    const listed = await runtime.command({ type: 'list' });
    expect(listed.lines[1]).toBe('🐾 Pip · frog-1 (not installed)');
    const site = createPetRuntime(io, SITE_SURFACE);
    await site.start();
    expect((await site.command({ type: 'list' })).lines[1]).toBe(
      '🐾 Pip · frog-1 (not installed: /pet adopt frog-1)',
    );
  });

  test('a corrupt roster shows no pets and is not overwritten', async () => {
    const { io, contents } = fakeIO({ [ROSTER]: '{nope' });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    expect(shownIds(runtime)).toEqual([]);
    expect(contents.get(ROSTER)).toBe('{nope');
  });

  test('edits made elsewhere are picked up on the sixteenth tick', async () => {
    const { io } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    await io.writeText(ROSTER, serializeRoster(roster(['a', 'cat', 'Mo'], ['b', 'duck', 'Duck'])));
    await tickTimes(runtime, 15);
    expect(shownIds(runtime)).toEqual(['a']);
    await runtime.tick();
    expect(shownIds(runtime)).toEqual(['a', 'b']);
  });

  test('a poll that fails does not break the tick loop', async () => {
    const { io } = fakeIO({ [ROSTER]: mo });
    const failing: RuntimeIO = {
      ...io,
      mtimeMs: async () => {
        throw new Error('disk gone');
      },
    };
    await tickTimes(createPetRuntime(failing, SURFACE), 32);
  });
});

describe('the session', () => {
  const idle = async (runtime: PetRuntime, advance: (ms: number) => void) => {
    for (let i = 0; i < (IDLE_MS + 1000) / TICK_MS; i++) {
      advance(TICK_MS);
      await runtime.tick();
    }
  };
  const poses = (runtime: PetRuntime) => [...runtime.plan().placements.values()].map((p) => p.pose);

  test('pets fall asleep when idle and wake on session activity', async () => {
    const { io, advance } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    await idle(runtime, advance);
    expect(poses(runtime)).toEqual(['sleep']);
    runtime.activity();
    expect(poses(runtime)).not.toContain('sleep');
  });

  test('pets stay awake while the agent is working', async () => {
    const { io, advance } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    runtime.working(true);
    await idle(runtime, advance);
    expect(poses(runtime)).not.toContain('sleep');
  });

  test('the strip disappears when the terminal is too narrow and returns when it widens', async () => {
    const { io } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    runtime.resize(30);
    expect(shownIds(runtime)).toEqual([]);
    runtime.resize(100);
    expect(shownIds(runtime)).toEqual(['a']);
  });
});

describe('commands', () => {
  const started = async (files: Record<string, string> = { [ROSTER]: mo }) => {
    const { io, contents } = fakeIO(files);
    const runtime = createPetRuntime(io, SURFACE);
    await runtime.start();
    return { runtime, contents };
  };
  const saved = (contents: Map<string, string>) =>
    parseRoster(JSON.parse(contents.get(ROSTER) ?? 'null'));

  test('add saves the pet, shows it and replies with a toast', async () => {
    const { runtime, contents } = await started();
    const reply = await runtime.command({ type: 'add', what: 'duck', name: 'Quackers' });
    expect(reply).toEqual({ kind: 'toast', lines: ['Quackers joined the strip.'] });
    expect(saved(contents).pets.map((p) => p.name)).toEqual(['Mo', 'Quackers']);
    expect(shownIds(runtime)).toHaveLength(2);
    expect(runtime.names()).toEqual(['Mo', 'Quackers']);
  });

  test('add of a word the shelf lacks replies with the kinds and the usage and writes nothing', async () => {
    const { runtime, contents } = await started();
    const reply = await runtime.command({ type: 'add', what: 'fox', name: null });
    expect(reply.kind).toBe('log');
    expect(reply.lines).toEqual([
      'Pick a kind: cat, duck, crab, dog.',
      ...usageOf(SURFACE).split('\n'),
    ]);
    expect(contents.get(ROSTER)).toBe(mo);
  });

  test('list replies with a log and writes nothing', async () => {
    const { runtime, contents } = await started();
    const reply = await runtime.command({ type: 'list' });
    expect(reply.kind).toBe('log');
    expect(reply.lines.join('\n')).toContain('Mo');
    expect(contents.get(ROSTER)).toBe(mo);
  });

  test('commands act on the roster as it is on disk, not on a stale copy', async () => {
    const { runtime, contents } = await started();
    contents.set(ROSTER, serializeRoster(roster(['b', 'crab', 'Cheri'])));
    const reply = await runtime.command({ type: 'remove', name: 'Cheri' });
    expect(reply.lines).toEqual(['Cheri wandered off.']);
    expect(saved(contents).pets).toEqual([]);
  });

  test('hide takes the pets off the strip and show brings them back', async () => {
    const { runtime, contents } = await started();
    await runtime.command({ type: 'hide' });
    expect(saved(contents).hidden).toBe(true);
    expect(shownIds(runtime)).toEqual([]);
    await runtime.command({ type: 'show' });
    expect(shownIds(runtime)).toEqual(['a']);
  });

  test('ball puts a ball on the strip', async () => {
    const { runtime } = await started();
    expect(ballShown(runtime)).toBe(false);
    const reply = await runtime.command({ type: 'ball' });
    expect(reply).toEqual({ kind: 'toast', lines: ['Threw a ball.'] });
    expect(ballShown(runtime)).toBe(true);
  });

  test('help lists force-image only for a harness that offers it', async () => {
    for (const forceImage of [true, false]) {
      const runtime = createPetRuntime(fakeIO({ [ROSTER]: mo }).io, { forceImage, adopt: false });
      const reply = await runtime.command({ type: 'help' });
      expect(reply.kind).toBe('log');
      expect(reply.lines.join('\n').includes('force-image')).toBe(forceImage);
    }
  });
});

describe('choices', () => {
  const frog = { id: 'f1', kind: 'frog-1', name: 'Pip' };
  const file = JSON.stringify({
    version: 1,
    hidden: false,
    pets: [{ id: 'a', kind: 'cat', name: 'Mo' }, frog],
  });
  const started = async () => {
    const runtime = createPetRuntime(fakeIO({ [ROSTER]: file }).io, SURFACE);
    await runtime.start();
    return runtime;
  };

  test('add offers the kinds in any case of the verb', async () => {
    const runtime = await started();
    expect(runtime.choices('add')).toEqual(['cat', 'duck', 'crab', 'dog']);
    expect(runtime.choices('ADD')).toEqual(['cat', 'duck', 'crab', 'dog']);
  });

  test('rename and remove offer every pet on the roster, installed or not', async () => {
    const runtime = await started();
    expect(runtime.choices('Rename')).toEqual(['Mo', 'Pip']);
    expect(runtime.choices('remove')).toEqual(['Mo', 'Pip']);
    expect(runtime.names()).toEqual(['Mo']);
  });

  test('verbs without a value to pick offer nothing', async () => {
    const runtime = await started();
    for (const verb of ['list', 'ball', 'hide', 'show', 'help', 'force-image', 'dance']) {
      expect(runtime.choices(verb)).toEqual([]);
    }
  });

  test('a pet added by a command shows up at once', async () => {
    const runtime = await started();
    await runtime.command({ type: 'add', what: 'duck', name: 'Quackers' });
    expect(runtime.choices('remove')).toEqual(['Mo', 'Pip', 'Quackers']);
  });
});
