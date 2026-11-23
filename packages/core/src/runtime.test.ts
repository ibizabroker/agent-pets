import { describe, expect, test } from 'bun:test';
import { parseRoster, serializeRoster } from './roster';
import { createPetRuntime, type PetRuntime, type RuntimeIO } from './runtime';
import { fakeIO, roster, testArt } from './testkit';

const ROSTER = '/home/.agent-pets/pets.json';
const mo = serializeRoster(roster(['a', 'cat', 'Mo']));

const tickTimes = async (runtime: PetRuntime, n: number) => {
  for (let i = 0; i < n; i++) {
    await runtime.tick();
  }
};

const shownIds = (runtime: PetRuntime) => runtime.scene(testArt).pets.map((p) => p.id as string);

describe('roster sync', () => {
  test('the first run writes a roster with one random pet and shows it', async () => {
    const { io, contents } = fakeIO();
    const runtime = createPetRuntime(io);
    await runtime.start();
    const written = parseRoster(JSON.parse(contents.get(ROSTER) ?? 'null'));
    expect(written.pets).toHaveLength(1);
    expect(shownIds(runtime)).toEqual([written.pets[0]?.id as string]);
  });

  test('an existing roster is shown and left alone', async () => {
    const { io, contents } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io);
    await runtime.start();
    expect(contents.get(ROSTER)).toBe(mo);
    expect(shownIds(runtime)).toEqual(['a']);
  });

  test('a corrupt roster shows no pets and is not overwritten', async () => {
    const { io, contents } = fakeIO({ [ROSTER]: '{nope' });
    const runtime = createPetRuntime(io);
    await runtime.start();
    expect(shownIds(runtime)).toEqual([]);
    expect(contents.get(ROSTER)).toBe('{nope');
  });

  test('edits made elsewhere are picked up on the sixteenth tick', async () => {
    const { io } = fakeIO({ [ROSTER]: mo });
    const runtime = createPetRuntime(io);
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
    await tickTimes(createPetRuntime(failing), 32);
  });
});
