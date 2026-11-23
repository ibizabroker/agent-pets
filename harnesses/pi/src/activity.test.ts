import { describe, expect, test } from 'bun:test';
import { watchActivity } from './activity';

const setup = (live = true) => {
  const handlers = new Map<string, (event: unknown) => void>();
  const log: string[] = [];
  const pets = {
    activity: () => void log.push('activity'),
    working: (on: boolean) => void log.push(`working:${on}`),
  };
  watchActivity(
    {
      on: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler),
    } as never,
    () => (live ? pets : undefined),
  );
  return { log, fire: (type: string, event: object = {}) => handlers.get(type)?.(event) };
};

describe('watchActivity', () => {
  test('a turn is working from agent_start until agent_settled', () => {
    const { fire, log } = setup();
    fire('agent_start');
    fire('agent_settled');
    expect(log).toEqual(['working:true', 'working:false']);
  });

  test('a typed prompt and a tool call count as activity', () => {
    const { fire, log } = setup();
    fire('input', { source: 'interactive' });
    fire('tool_execution_start');
    expect(log).toEqual(['activity', 'activity']);
  });

  test('input an extension sent itself is not the user being active', () => {
    const { fire, log } = setup();
    fire('input', { source: 'extension' });
    expect(log).toEqual([]);
  });

  test('events before the pets start, or after they stop, are ignored', () => {
    const { fire, log } = setup(false);
    fire('agent_start');
    fire('input', { source: 'rpc' });
    expect(log).toEqual([]);
  });
});
