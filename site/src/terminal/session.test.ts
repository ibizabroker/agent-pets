import { describe, expect, test } from 'bun:test';
import { createPetRuntime, SITE_SURFACE, subcommandsOf } from '@agent-pets/core';
import { seeded } from '../../../packages/core/src/testkit';
import { memoryIO } from './memoryIO';
import { BUSY_MS, createSession, JOKES, pickJoke, routeLine, type Later } from './session';

const VERBS = subcommandsOf(SITE_SURFACE).map((sub) => sub.name);

const setup = async () => {
  const runtime = createPetRuntime(memoryIO(), SITE_SURFACE);
  await runtime.start();
  const working: boolean[] = [];
  const timers: { ms: number; run: () => void }[] = [];
  const later: Later = (ms, run) => {
    const timer = { ms, run };
    timers.push(timer);
    return () => timers.splice(timers.indexOf(timer), 1);
  };
  const watched = {
    ...runtime,
    working: (on: boolean) => {
      working.push(on);
      runtime.working(on);
    },
  };
  return { session: createSession(watched, seeded(7), later), working, timers };
};

describe('jokes', () => {
  test('there are 6 to 8, each ending with a real /pet command', () => {
    expect(JOKES.length).toBeGreaterThanOrEqual(6);
    expect(JOKES.length).toBeLessThanOrEqual(8);
    for (const joke of JOKES) {
      const verb = /\/pet (\S+)(?: \S+)?$/.exec(joke)?.[1];
      expect([joke, VERBS.includes(verb ?? '')]).toEqual([joke, true]);
    }
  });

  test('the picker never repeats the last joke and reaches every one', () => {
    const rng = seeded(3);
    const seen = new Set<number>();
    let last: number | null = null;
    for (let i = 0; i < 500; i++) {
      const next = pickJoke(rng, last);
      expect(next).not.toBe(last);
      expect(JOKES[next]).toBeDefined();
      seen.add(next);
      last = next;
    }
    expect(seen.size).toBe(JOKES.length);
  });
});

describe('routeLine', () => {
  test('sends /pet lines to the pets and anything else to the jokes', () => {
    expect(routeLine('  ')).toBeNull();
    expect(routeLine('/pet')).toEqual({ type: 'pet', args: '' });
    expect(routeLine(' /PET  add crab ')).toEqual({ type: 'pet', args: 'add crab' });
    expect(routeLine('/petting zoo')).toEqual({ type: 'joke' });
    expect(routeLine('ls -la')).toEqual({ type: 'joke' });
  });
});

describe('session', () => {
  test('a /pet line shows the command and the real reply, and nobody gets busy', async () => {
    const { session, working } = await setup();
    expect(await session.submit('/pet remove Squeaky')).toEqual([
      { kind: 'command', text: '/pet remove Squeaky' },
      { kind: 'reply', reply: { kind: 'toast', lines: ['Squeaky wandered off.'] } },
    ]);
    expect(working).toEqual([]);
  });

  test('any other line gets a joke and the pets look busy for 1 to 2 seconds', async () => {
    const { session, working, timers } = await setup();
    const [command, reply] = await session.submit('npm test');
    expect(command).toEqual({ kind: 'command', text: 'npm test' });
    expect(JOKES).toContain(reply?.kind === 'reply' ? (reply.reply.lines[0] ?? '') : '');
    expect(working).toEqual([true]);
    expect(timers).toHaveLength(1);
    expect(timers[0]!.ms).toBeGreaterThanOrEqual(BUSY_MS.min);
    expect(timers[0]!.ms).toBeLessThanOrEqual(BUSY_MS.max);
    timers[0]!.run();
    expect(working).toEqual([true, false]);
  });

  test('a second joke while busy restarts the wait instead of stacking it', async () => {
    const { session, timers } = await setup();
    const first = await session.submit('hello');
    const second = await session.submit('hello again');
    expect(timers).toHaveLength(1);
    expect(second[1]).not.toEqual(first[1]);
  });

  test('a blank line does nothing', async () => {
    const { session, working } = await setup();
    expect(await session.submit('   ')).toEqual([]);
    expect(working).toEqual([]);
  });
});

describe('commands in flight', () => {
  const slow = async () => {
    const runtime = createPetRuntime(memoryIO(), SITE_SURFACE);
    await runtime.start();
    const started: string[] = [];
    let release = () => {};
    const gate = new Promise<void>((open) => {
      release = open;
    });
    const command: typeof runtime.command = async (cmd) => {
      started.push(cmd.type);
      await gate;
      return runtime.command(cmd);
    };
    return { session: createSession({ ...runtime, command }, seeded(1)), started, release };
  };

  test('run one after another, so a second never reads the roster the first is changing', async () => {
    const { session, started, release } = await slow();
    const first = session.submit('/pet ball');
    const second = session.submit('/pet hide');
    await new Promise((tick) => setTimeout(tick, 5));
    expect(started).toEqual(['ball']);
    release();
    await Promise.all([first, second]);
    expect(started).toEqual(['ball', 'hide']);
  });

  test('a command that throws gets a short reply and the next command still runs', async () => {
    const runtime = createPetRuntime(memoryIO(), SITE_SURFACE);
    await runtime.start();
    let broken = true;
    const command: typeof runtime.command = async (cmd) => {
      if (broken) {
        broken = false;
        throw new Error('boom');
      }
      return runtime.command(cmd);
    };
    const session = createSession({ ...runtime, command }, seeded(1));
    const [, reply] = await session.submit('/pet adopt cat-2');
    expect(reply).toEqual({
      kind: 'reply',
      reply: { kind: 'log', lines: ["That didn't work. Try again."] },
    });
    const [, next] = await session.submit('/pet list');
    expect(next?.kind === 'reply' && next.reply.lines[0]).toBe('Your pets (3 of 3):');
  });
});
