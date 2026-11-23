import {
  createPetRuntime,
  TICK_MS,
  type CommandSurface,
} from '@agent-pets/core';
import { Plugin } from '@opencode/plugin/tui';
import { createSignal } from 'solid-js';
import { ART } from './art';
import { nodeIO } from './nodeIO';
import { Strip } from './strip';

const SURFACE: CommandSurface = { forceImage: false };

export default Plugin.define({
  id: 'agent-pets',
  async setup(context) {
    const runtime = createPetRuntime(nodeIO(), SURFACE);
    await runtime.start();
    const [frame, setFrame] = createSignal(0);
    const timer = setInterval(() => {
      runtime.tick().catch(() => {});
      setFrame((n) => n + 1);
    }, TICK_MS);
    const dispose = context.ui.slot({
      append: 'app',
      render: () => <Strip runtime={runtime} art={ART} frame={frame} />,
    });
    return () => {
      clearInterval(timer);
      dispose();
    };
  },
});
