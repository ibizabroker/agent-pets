import { createPetRuntime, type CommandSurface } from '@agent-pets/core';
import { Plugin } from '@opencode/plugin/tui';
import { ART } from './art';
import { nodeIO } from './nodeIO';
import { Strip } from './strip';

const SURFACE: CommandSurface = { forceImage: false };

export default Plugin.define({
  id: 'agent-pets',
  async setup(context) {
    const runtime = createPetRuntime(nodeIO(), SURFACE);
    await runtime.start();
    return context.ui.slot({
      append: 'app',
      render: () => <Strip runtime={runtime} art={ART} />,
    });
  },
});
