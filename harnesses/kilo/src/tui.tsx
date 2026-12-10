import {
  createPetRuntime,
  petDescription,
  runPet,
  TICK_MS,
  usageHint,
  type Rgb,
} from '@agent-pets/core';
import { nodeIO, nodeLibrary } from '@agent-pets/core/node';
import { imageBank, PictureStrip, Strip } from '@agent-pets/opentui';
import type { TuiPluginApi, TuiPluginModule } from '@kilocode/plugin/tui';
import { join } from 'node:path';
import { createSignal, Show } from 'solid-js';
import { watchActivity } from './activity';
import { rendererBackground } from './background';
import { openPetMenu } from './menu';
import { SURFACE } from './surface';
import { typedPetInput } from './typed';

const tui = async (api: TuiPluginApi) => {
  const library = nodeLibrary();
  const runtime = createPetRuntime({ ...nodeIO('kilo'), library }, SURFACE);
  await runtime.start();
  runtime.choices('adopt');
  const images = imageBank(join(import.meta.dirname, 'art'), library.sheet);
  const blocksOnly = process.env.AGENT_PETS_DRAW === 'block';
  const [kitty, setKitty] = createSignal(
    !blocksOnly && api.renderer.capabilities?.kitty_graphics === true,
  );
  const onCapabilities = (caps: { kitty_graphics: boolean }) =>
    setKitty(!blocksOnly && caps.kitty_graphics);
  api.renderer.on('capabilities', onCapabilities);
  const dialogOpen = () => api.mode.current() === 'modal';
  const background = (): Rgb | null => {
    const [r, g, b, a] = api.theme.current.background.toInts();
    return a === 255 ? [r, g, b] : null;
  };
  const terminal = rendererBackground(api.renderer);
  process.once('exit', terminal.reset);
  const [frame, setFrame] = createSignal(0);
  const timer = setInterval(() => {
    terminal.paint(kitty() ? background() : null);
    runtime.tick().catch(() => {});
    setFrame((n) => n + 1);
  }, TICK_MS);
  const typedUsage = () => {
    frame();
    return usageHint(
      api.renderer.currentFocusedEditor?.plainText ?? '',
      SURFACE,
    );
  };
  const usageRow = () => (
    <Show when={typedUsage()}>
      {(usage) => <text fg={api.theme.current.textMuted}>{usage()}</text>}
    </Show>
  );
  api.slots.register({
    slots: {
      home_prompt_right: usageRow,
      session_prompt_right: usageRow,
      app: () => (
        <Show
          when={kitty()}
          fallback={<Strip runtime={runtime} frame={frame} />}
        >
          <PictureStrip
            runtime={runtime}
            frame={frame}
            images={images}
            background={background}
            dimmed={dialogOpen}
          />
        </Show>
      ),
    },
  });

  const pet = async (input: string) => {
    const reply = await runPet(runtime, input);
    const message = reply.lines.join('\n');
    if (reply.kind === 'log') {
      api.ui.dialog.replace(() => (
        <api.ui.DialogAlert
          title="/pet"
          message={message}
          onConfirm={() => api.ui.dialog.clear()}
        />
      ));
    } else {
      api.ui.toast({ title: 'agent-pets', message, variant: 'success' });
    }
  };

  api.keymap.registerLayer({
    commands: [
      {
        name: 'agent-pets.pet',
        title: 'Pet',
        desc: petDescription(SURFACE),
        category: 'Plugin',
        namespace: 'palette',
        slashName: 'pet',
        run: () =>
          openPetMenu(api.ui, runtime.choices, (input) => void pet(input)),
      },
    ],
  });
  api.keymap.registerLayer({
    mode: 'base',
    bindings: [
      {
        key: 'return',
        desc: 'Run a typed /pet command',
        cmd: () => {
          const editor = api.renderer.currentFocusedEditor;
          const input = typedPetInput(editor?.plainText ?? '');
          if (editor === null || input === null) {
            return false;
          }
          editor.setText('');
          void pet(input);
          return true;
        },
      },
    ],
  });

  const unwatch = watchActivity(api.event, runtime);
  api.lifecycle.onDispose(() => {
    unwatch();
    api.renderer.off('capabilities', onCapabilities);
    clearInterval(timer);
    process.off('exit', terminal.reset);
    terminal.reset();
  });
};

const plugin: TuiPluginModule & { id: string } = { id: 'agent-pets', tui };

export default plugin;
