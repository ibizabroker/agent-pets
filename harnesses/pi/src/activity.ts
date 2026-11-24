import type { PetRuntime } from '@agent-pets/core';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

export const watchActivity = (
  pi: Pick<ExtensionAPI, 'on'>,
  current: () => Pick<PetRuntime, 'activity' | 'working'> | undefined,
): void => {
  pi.on('input', (event) => {
    if (event.source !== 'extension') {
      current()?.activity();
    }
  });
  pi.on('agent_start', () => current()?.working(true));
  pi.on('tool_execution_start', () => current()?.activity());
  pi.on('agent_settled', () => current()?.working(false));
  pi.on('agent_end', (_event, ctx) => {
    if (ctx.isIdle()) {
      current()?.working(false);
    }
  });
};
