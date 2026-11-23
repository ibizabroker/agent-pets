import { describe, expect, test } from 'bun:test';
import { createPetRuntime } from '@agent-pets/core';
import { fakeIO } from '../../../packages/core/src/testkit';
import { PET_DESCRIPTION, runPet, SURFACE } from './pet';

const runtime = () => createPetRuntime(fakeIO().io, SURFACE);

describe('runPet', () => {
  test('no input from the palette shows help without force-image', async () => {
    const reply = await runPet(runtime(), undefined);
    expect(reply.kind).toBe('log');
    expect(reply.lines.join('\n')).toContain('/pet spawn');
    expect(reply.lines.join('\n')).not.toContain('force-image');
  });

  test('force-image is an error that does not offer it', async () => {
    const reply = await runPet(runtime(), 'force-image on');
    expect(reply.kind).toBe('log');
    expect(reply.lines[0]).toBe('Unknown command "force-image".');
    expect(reply.lines.join('\n')).not.toContain('/pet force-image');
  });

  test('spawn answers with a toast and list shows the new pet', async () => {
    const pets = runtime();
    const spawned = await runPet(pets, 'spawn duck Quackers');
    expect(spawned.kind).toBe('toast');
    const listed = await runPet(pets, 'list');
    expect(listed.kind).toBe('log');
    expect(listed.lines.join('\n')).toContain('Quackers');
  });
});

const COMMAND_LIST_DESCRIPTION_COLUMNS = 57;

describe('PET_DESCRIPTION', () => {
  test('lists every subcommand in brackets, like /goal and /review, without force-image', () => {
    expect(PET_DESCRIPTION).toBe('Your pets [spawn|rename|remove|list|ball|hide|show|help]');
  });

  test('fits whole in the description column of OpenCode command list', () => {
    expect(PET_DESCRIPTION.length).toBeLessThanOrEqual(COMMAND_LIST_DESCRIPTION_COLUMNS);
  });
});
