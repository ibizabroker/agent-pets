import { createPetRuntime, TICK_MS, type Rgb } from '@agent-pets/core';
import { Plugin } from '@opencode/plugin/tui';
import { join } from 'node:path';
import { createSignal, Show } from 'solid-js';
import { watchActivity } from './activity';
import { ART } from './art';
import { imageBank } from './images';
import { nodeIO } from '@agent-pets/core/node';
import { PET_DESCRIPTION, runPet, SURFACE } from './pet';
import { PictureStrip } from './picture';
import { Strip } from './strip';
import { terminalBackground } from './terminalBackground';

export default Plugin.define({
  id: 'agent-pets',
  async setup(context) {
    const runtime = createPetRuntime(nodeIO(), SURFACE);
    await runtime.start();
    const images = imageBank(join(import.meta.dirname, 'art'));
    const blocksOnly = process.env.AGENT_PETS_DRAW === 'block';
    const [kitty, setKitty] = createSignal(
      !blocksOnly && context.renderer.capabilities?.kitty_graphics === true,
    );
    const onCapabilities = (caps: { kitty_graphics: boolean }) =>
      setKitty(!blocksOnly && caps.kitty_graphics);
    context.renderer.on('capabilities', onCapabilities);
    const dialogOpen = () => context.keymap.mode.current() === 'modal';
    const background = (): Rgb | null => {
      const [r, g, b, a] = context.theme.background.base.toInts();
      return a === 255 ? [r, g, b] : null;
    };
    const terminal = terminalBackground((text) => process.stdout.write(text));
    process.once('exit', terminal.reset);
    const [frame, setFrame] = createSignal(0);
    const timer = setInterval(() => {
      terminal.paint(kitty() ? background() : null);
      runtime.tick().catch(() => {});
      setFrame((n) => n + 1);
    }, TICK_MS);
    const dispose = context.ui.slot({
      append: 'app',
      render: () => (
        <Show
          when={kitty()}
          fallback={<Strip runtime={runtime} art={ART} frame={frame} />}
        >
          <PictureStrip
            runtime={runtime}
            art={ART}
            frame={frame}
            images={images}
            background={background}
            dimmed={dialogOpen}
          />
        </Show>
      ),
    });
    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        {
          id: 'agent-pets.pet',
          title: 'Pet',
          description: PET_DESCRIPTION,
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
      context.renderer.off('capabilities', onCapabilities);
      clearInterval(timer);
      process.off('exit', terminal.reset);
      terminal.reset();
      dispose();
    };
  },
});
