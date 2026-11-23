import { createPetRuntime, TICK_MS } from '@agent-pets/core';
import { Plugin } from '@opencode/plugin/tui';
import { createSignal } from 'solid-js';
import { watchActivity } from './activity';
import { ART } from './art';
import { nodeIO } from './nodeIO';
import { runPet, SURFACE } from './pet';
import { Strip } from './strip';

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
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        {
          id: 'agent-pets.pet',
          title: 'Pet',
          description: 'Spawn, rename and play with your pets',
          palette: true,
          slash: { name: 'pet', arguments: true },
          async run(input) {
            const reply = await runPet(runtime, input);
            const message = reply.lines.join('\n');
            if (reply.kind === 'log') {
              await context.ui.dialog.alert({ title: '/pet', message });
            } else {
              context.ui.toast.show({
                title: 'agent-pets',
                message,
                variant: 'success',
              });
            }
          },
        },
      ],
    }));
    const unwatch = watchActivity(context.data, runtime);
    return () => {
      unwatch();
      clearInterval(timer);
      dispose();
    };
  },
});
