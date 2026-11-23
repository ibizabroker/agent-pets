import { describe, expect, test } from 'bun:test';
import { watchActivity } from './activity';

const setup = () => {
  const handlers = new Map<string, () => void>();
  const log: string[] = [];
  const data = {
    on: (type: string, handler: () => void) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    },
  };
  const pets = {
    activity: () => log.push('activity'),
    working: (on: boolean) => log.push(`working:${on}`),
  };
  const off = watchActivity(data as never, pets);
  return { handlers, log, off, fire: (type: string) => handlers.get(type)?.() };
};

describe('watchActivity', () => {
  test('a started turn is working and each way a turn ends stops it', () => {
    const { fire, log } = setup();
    fire('session.execution.started');
    for (const end of ['succeeded', 'failed', 'interrupted']) {
      fire(`session.execution.${end}`);
    }
    expect(log).toEqual(['working:true', 'working:false', 'working:false', 'working:false']);
  });

  test('a prompt and a tool call count as activity', () => {
    const { fire, log } = setup();
    fire('session.inbox.enqueued');
    fire('session.tool.called');
    expect(log).toEqual(['activity', 'activity']);
  });

  test('stopping the watch unsubscribes every handler', () => {
    const { handlers, off } = setup();
    expect(handlers.size).toBe(6);
    off();
    expect(handlers.size).toBe(0);
  });
});
