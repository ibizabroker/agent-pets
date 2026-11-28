import { terminalBackground } from '@agent-pets/opentui/terminalBackground';
import type { TuiPluginApi } from '@kilocode/plugin/tui';

type QueuedBehindRenderThreadFrames = { writeOut(text: string): unknown };

export const rendererBackground = (renderer: TuiPluginApi['renderer']) =>
  terminalBackground((text) =>
    renderer.isDestroyed
      ? process.stdout.write(text)
      : (renderer as unknown as QueuedBehindRenderThreadFrames).writeOut(text),
  );
