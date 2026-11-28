import { describe, expect, test } from 'bun:test';
import { REGIONS } from './regions';
import { createSite, type SiteEvent } from './site';

const record = () => {
  const site = createSite();
  const events: SiteEvent[] = [];
  const unsubscribe = site.subscribe((event) => events.push(event));
  return { site, events, unsubscribe };
};

describe('site', () => {
  test('starts on Claude Code with pictures', () => {
    expect(createSite().state()).toEqual({ harness: 'claude-code', drawMode: 'pictures' });
  });

  test('an update tells subscribers the new and previous state', () => {
    const { site, events } = record();
    site.update({ harness: 'kilo' });
    expect(events).toEqual([
      {
        type: 'state',
        state: { harness: 'kilo', drawMode: 'pictures' },
        previous: { harness: 'claude-code', drawMode: 'pictures' },
      },
    ]);
    expect(site.state().harness).toBe('kilo');
  });

  test('an update that changes nothing stays quiet', () => {
    const { site, events } = record();
    site.update({ drawMode: 'pictures' });
    expect(events).toEqual([]);
  });

  test('typing a command reaches subscribers without touching state', () => {
    const { site, events } = record();
    site.typeCommand('/pet spawn crab');
    expect(events).toEqual([{ type: 'type-command', command: '/pet spawn crab' }]);
    expect(site.state()).toEqual({ harness: 'claude-code', drawMode: 'pictures' });
  });

  test('an unsubscribed listener hears nothing more', () => {
    const { site, events, unsubscribe } = record();
    unsubscribe();
    site.update({ drawMode: 'blocks' });
    expect(events).toEqual([]);
  });
});

describe('regions', () => {
  test('index.html has every region exactly once', async () => {
    const html = await Bun.file(new URL('../../index.html', import.meta.url)).text();
    for (const name of REGIONS) {
      expect([name, html.split(`data-region="${name}"`).length - 1]).toEqual([name, 1]);
    }
  });
});
