import { terminalBackground } from '@agent-pets/opentui/terminalBackground';
import type { CliRenderer } from '@opentui/core';

type OrderedWithFrames = {
  nativeSession?: { readonly open: boolean; write(bytes: Uint8Array): boolean };
};

const encoder = new TextEncoder();

export const rendererBackground = (renderer: CliRenderer) =>
  terminalBackground((text) => {
    const session = (renderer as unknown as OrderedWithFrames).nativeSession;
    return session?.open ? session.write(encoder.encode(text)) : process.stdout.write(text);
  });
