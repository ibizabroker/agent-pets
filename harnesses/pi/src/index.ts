import { createPetRuntime, SURFACE } from '@agent-pets/core';
import { nodeIO } from '@agent-pets/core/node';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { ART } from './art';
import { mountStrip } from './strip';

export default function (pi: ExtensionAPI) {
  let stop: (() => void) | undefined;

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }
    const runtime = createPetRuntime(nodeIO(), SURFACE);
    await runtime.start();
    stop = mountStrip(ctx.ui, runtime, ART);
  });

  pi.on('session_shutdown', () => {
    stop?.();
    stop = undefined;
  });
}
