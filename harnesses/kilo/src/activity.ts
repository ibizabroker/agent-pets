import type { PetRuntime } from '@agent-pets/core';
import type { TuiEventBus } from '@kilocode/plugin/tui';

type Pets = Pick<PetRuntime, 'activity' | 'working'>;

export const watchActivity = (events: TuiEventBus, pets: Pets): (() => void) => {
  const offs = [
    events.on('session.status', (event) => {
      pets.working(event.properties.status.type !== 'idle');
    }),
    events.on('message.updated', (event) => {
      if (event.properties.info.role === 'user') {
        pets.activity();
      }
    }),
    events.on('message.part.updated', (event) => {
      const { part } = event.properties;
      if (part.type === 'tool' && part.state.status === 'running') {
        pets.activity();
      }
    }),
  ];
  return () => offs.forEach((off) => off());
};
