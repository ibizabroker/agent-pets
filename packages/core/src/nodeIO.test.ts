import { afterEach, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nodeIO } from './nodeIO';
import { runPet } from './pet';
import { createPetRuntime } from './runtime';

const SURFACE = { forceImage: false, adopt: false };
const homes: string[] = [];

const freshHome = () => {
  const home = mkdtempSync(join(tmpdir(), 'agent-pets-home-'));
  homes.push(home);
  return home;
};

afterEach(() => {
  for (const home of homes.splice(0)) {
    rmSync(home, { recursive: true, force: true });
  }
});

test('each harness keeps its own pets in the same home', async () => {
  const home = freshHome();
  const opencode = createPetRuntime(nodeIO('opencode', home), SURFACE);
  await opencode.start();
  await runPet(opencode, 'add duck Quack');

  const kilo = createPetRuntime(nodeIO('kilo', home), SURFACE);
  await kilo.start();

  expect(opencode.names()).toContain('Quack');
  expect(kilo.names()).toHaveLength(1);
  expect(kilo.names()).not.toContain('Quack');
});

test('a harness finds its pets again after a restart', async () => {
  const home = freshHome();
  const first = createPetRuntime(nodeIO('pi', home), SURFACE);
  await first.start();
  await runPet(first, 'add crab Pinch');

  const again = createPetRuntime(nodeIO('pi', home), SURFACE);
  await again.start();

  expect(again.names()).toEqual(first.names());
});
