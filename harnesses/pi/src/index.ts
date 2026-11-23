import { createPetRuntime, SURFACE, type PetRuntime } from '@agent-pets/core';
import { nodeIO } from '@agent-pets/core/node';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export default function (pi: ExtensionAPI) {
  let runtime: PetRuntime | undefined;

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }
    runtime = createPetRuntime(nodeIO(), SURFACE);
    await runtime.start();
  });

  pi.on('session_shutdown', () => {
    runtime = undefined;
  });
}
