import { describe, expect, test } from 'bun:test';
import { watchActivity } from './activity';

const setup = () => {
  const handlers = new Map<string, (event: unknown) => void>();
  const log: string[] = [];
  const events = {
    on: (type: string, handler: (event: unknown) => void) => {
      handlers.set(type, handler);
      return () => handlers.delete(type);
    },
  };
  const pets = {
    activity: () => log.push('activity'),
    working: (on: boolean) => log.push(`working:${on}`),
  };
  const off = watchActivity(events as never, pets);
  const fire = (type: string, properties: unknown) => handlers.get(type)?.({ type, properties });
  return { handlers, log, off, fire };
};

describe('watchActivity', () => {
  test('a busy or retrying session is working and an idle one stops', () => {
    const { fire, log } = setup();
    for (const type of ['busy', 'retry', 'idle']) {
      fire('session.status', { status: { type } });
    }
    expect(log).toEqual(['working:true', 'working:true', 'working:false']);
  });

  test('a user message and a running tool count as activity', () => {
    const { fire, log } = setup();
    fire('message.updated', { info: { role: 'user' } });
    fire('message.updated', { info: { role: 'assistant' } });
    fire('message.part.updated', { part: { type: 'tool', state: { status: 'pending' } } });
    fire('message.part.updated', { part: { type: 'tool', state: { status: 'running' } } });
    fire('message.part.updated', { part: { type: 'text', text: 'hi' } });
    expect(log).toEqual(['activity', 'activity']);
  });

  test('stopping the watch unsubscribes every handler', () => {
    const { handlers, off } = setup();
    expect(handlers.size).toBe(3);
    off();
    expect(handlers.size).toBe(0);
  });
});
