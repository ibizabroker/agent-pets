import { describe, expect, test } from 'bun:test';
import { createPetRuntime, runPet, SURFACE } from '@agent-pets/core';
import { memoryIO } from './memoryIO';

const started = async () => {
  const runtime = createPetRuntime(memoryIO(), SURFACE);
  await runtime.start();
  return runtime;
};

describe('memoryIO', () => {
  test('every visit starts with Mochi the cat, Noodle the dog and Squeaky the duck', async () => {
    const runtime = await started();
    expect(runtime.names()).toEqual(['Mochi', 'Noodle', 'Squeaky']);
    expect((await runPet(runtime, 'list')).lines).toEqual([
      'Your pets (3 of 3):',
      '🐈 Mochi · cat',
      '🐕 Noodle · dog',
      '🦆 Squeaky · duck',
    ]);
  });

  test('a full strip turns away a fourth pet', async () => {
    const runtime = await started();
    expect((await runPet(runtime, 'spawn crab')).lines).toEqual([
      'You already have 3 pets. Remove one first.',
    ]);
  });

  test('changes stay for the visit and a new visit starts fresh', async () => {
    const runtime = await started();
    await runPet(runtime, 'remove Squeaky');
    await runPet(runtime, 'spawn crab Pinch');
    expect(runtime.names()).toEqual(['Mochi', 'Noodle', 'Pinch']);
    expect((await started()).names()).toEqual(['Mochi', 'Noodle', 'Squeaky']);
  });
});
