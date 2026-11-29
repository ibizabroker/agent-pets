import { terminalBackground } from '@agent-pets/opentui/terminalBackground';
import type { CliRenderer } from '@opentui/core';

export const rendererBackground = (_renderer: CliRenderer) =>
  terminalBackground((text) => process.stdout.write(text));
