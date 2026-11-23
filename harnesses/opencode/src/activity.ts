import type { PetRuntime } from '@agent-pets/core';
import type { Plugin } from '@opencode/plugin/tui';

type Pets = Pick<PetRuntime, 'activity' | 'working'>;

export const watchActivity = (
  data: Pick<Plugin.Context['data'], 'on'>,
  pets: Pets,
): (() => void) => {
  const started = () => pets.working(true);
  const stopped = () => pets.working(false);
  const active = () => pets.activity();
  const offs = [
    data.on('session.execution.started', started),
    data.on('session.execution.succeeded', stopped),
    data.on('session.execution.failed', stopped),
    data.on('session.execution.interrupted', stopped),
    data.on('session.inbox.enqueued', active),
    data.on('session.tool.called', active),
  ];
  return () => offs.forEach((off) => off());
};
