import { describe, expect, test } from 'bun:test';
import { watchActivity } from './activity';

const setup = (live = true) => {
  const handlers = new Map<string, (event: unknown, ctx: unknown) => void>();
  const log: string[] = [];
  const pets = {
    activity: () => void log.push('activity'),
    working: (on: boolean) => void log.push(`working:${on}`),
  };
  watchActivity(
    {
      on: (type: string, handler: (event: unknown, ctx: unknown) => void) =>
        handlers.set(type, handler),
    } as never,
    () => (live ? pets : undefined),
  );
  return {
    log,
    fire: (type: string, event: object = {}, idle = false) =>
      handlers.get(type)?.(event, { isIdle: () => idle }),
  };
};

describe('watchActivity', () => {
  test('on Pi, a turn is working from agent_start until agent_settled', () => {
    const { fire, log } = setup();
    fire('agent_start');
    fire('agent_end', {}, false);
    expect(log).toEqual(['working:true']);
    fire('agent_settled', {}, true);
    expect(log).toEqual(['working:true', 'working:false']);
  });

  test('on oh-my-pi, which has no agent_settled, a turn stops working at an idle agent_end', () => {
    const { fire, log } = setup();
    fire('agent_start');
    fire('agent_end', {}, true);
    expect(log).toEqual(['working:true', 'working:false']);
  });

  test('on oh-my-pi, a retry that starts again after agent_end is working again', () => {
    const { fire, log } = setup();
    fire('agent_start');
    fire('agent_end', {}, true);
    fire('agent_start');
    expect(log).toEqual(['working:true', 'working:false', 'working:true']);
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
