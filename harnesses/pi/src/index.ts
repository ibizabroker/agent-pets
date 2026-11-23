import { createPetRuntime, SURFACE, type PetRuntime } from '@agent-pets/core';
import { nodeIO } from '@agent-pets/core/node';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { watchActivity } from './activity';
import { ART } from './art';
import { registerPet } from './pet';
import { mountStrip } from './strip';

export default function (pi: ExtensionAPI) {
  let runtime: PetRuntime | undefined;
  let stop: (() => void) | undefined;

  registerPet(pi, () => runtime);
  watchActivity(pi, () => runtime);

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }
    const pets = createPetRuntime(nodeIO(), SURFACE);
    await pets.start();
    runtime = pets;
    stop = mountStrip(ctx.ui, pets, ART);
  });

  pi.on('session_shutdown', () => {
    stop?.();
    stop = undefined;
    runtime = undefined;
  });
}
