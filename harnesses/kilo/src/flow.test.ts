import { describe, expect, test } from 'bun:test';
import { argStep, createPetMenu, rootStep, waitForChoices, type Screen } from './flow';

const STARTERS = ['cat', 'duck', 'crab', 'dog'];

const sub = (name: string) => {
  const found = rootStep(STARTERS).options.find((row) => row.value.name === name);
  if (found === undefined) {
    throw new Error(`no ${name} row`);
  }
  return found.value;
};

describe('kilo /pet menu', () => {
  test('lists adopt and unadopt with their id argument', () => {
    const titles = rootStep(STARTERS).options.map((row) => row.title);
    expect(titles).toContain('adopt <id>');
    expect(titles).toContain('unadopt <id>');
  });

  test('offers the library ids as a list once they are known', () => {
    const step = argStep(sub('adopt'), ['adopt'], ['cat-2', 'owl']);
    expect(step).toEqual({
      kind: 'select',
      title: '/pet adopt <id>',
      options: [
        { title: 'cat-2', value: 'cat-2' },
        { title: 'owl', value: 'owl' },
      ],
    });
  });

  test('asks for the id in a prompt when no ids are known', () => {
    const step = argStep(sub('adopt'), ['adopt'], []);
    expect(step).toMatchObject({ kind: 'prompt', placeholder: '<id>' });
  });

  test('puts random first for an optional argument', () => {
    const step = argStep(sub('add'), ['add'], ['cat']);
    expect(step).toMatchObject({
      kind: 'select',
      options: [
        { title: 'random', value: '' },
        { title: 'cat', value: 'cat' },
      ],
    });
  });

  test('runs once every argument is given', () => {
    expect(argStep(sub('adopt'), ['adopt', 'cat-2'], [])).toEqual({
      kind: 'run',
      words: ['adopt', 'cat-2'],
    });
  });

  test('names the starter kinds on the add row until a pet is adopted', () => {
    const row = rootStep(STARTERS).options.find((r) => r.value.name === 'add');
    expect(row?.title).toBe('add [cat|duck|crab|dog] [name]');
  });

  test('follows the installed kinds on the add row and its prompt', () => {
    const kinds = [...STARTERS, 'cat-2'];
    const row = rootStep(kinds).options.find((r) => r.value.name === 'add');
    expect(row?.title).toBe('add [kind] [name]');
    expect(argStep(row!.value, ['add'], kinds)).toMatchObject({
      title: '/pet add [kind]',
    });
  });

  test('says the list is loading when it asks for an id early', () => {
    expect(argStep(sub('adopt'), ['adopt'], [], true)).toMatchObject({
      kind: 'prompt',
      placeholder: 'the library list is still loading, type an id',
    });
  });
});

describe('waiting for the library ids', () => {
  const clock = () => {
    let waited = 0;
    return {
      sleep: async (ms: number) => void (waited += ms),
      now: () => waited,
    };
  };

  test('returns the ids as soon as they arrive', async () => {
    const { sleep, now } = clock();
    const ids = await waitForChoices(() => (now() >= 3000 ? ['cat-2'] : []), sleep);
    expect(ids).toEqual(['cat-2']);
    expect(now()).toBe(3000);
  });

  test('gives up after the limit when they never arrive', async () => {
    const { sleep, now } = clock();
    expect(await waitForChoices(() => [], sleep, 5000)).toEqual([]);
    expect(now()).toBe(5000);
  });
});

describe('the menu steps', () => {
  const harness = (
    ids: () => readonly string[] = () => [],
    kinds = STARTERS,
    sleep: (ms: number) => Promise<void> = async () => undefined,
  ) => {
    const screens: Screen[] = [];
    const sent: string[] = [];
    const closers: (() => void)[] = [];
    const menu = createPetMenu({
      choicesFor: (verb) => (verb === 'add' ? kinds : verb === 'adopt' ? ids() : []),
      sleep,
      pet: (input) => void sent.push(input),
      notify: () => undefined,
      show: (screen, onClose) => {
        screens.push(screen);
        closers.push(onClose);
      },
      clear: () => undefined,
    });
    menu.open();
    return { screens, sent, dismiss: () => closers.at(-1)?.() };
  };

  const titles = (screen: Screen | undefined) =>
    screen?.kind === 'select' ? screen.options.map((o) => o.title) : [];

  test('shows the rows core lists, with adopt and unadopt', () => {
    const { screens } = harness();
    expect(titles(screens[0])).toEqual(rootStep(STARTERS).options.map((row) => row.title));
    expect(titles(screens[0])).toContain('adopt <id>');
  });

  test('follows the installed kinds on the add row', () => {
    const { screens } = harness(() => [], [...STARTERS, 'cat-2']);
    expect(titles(screens[0])).toContain('add [kind] [name]');
  });

  test('picking a row with a choice list opens that list', () => {
    const { screens } = harness(() => ['cat-2', 'owl']);
    pick(screens[0], 'adopt');
    expect(titles(screens[1])).toEqual(['cat-2', 'owl']);
  });

  const slowLibrary = () => {
    let waited = 0;
    const events: Record<number, () => void> = {};
    return {
      ids: () => (waited >= 3000 ? ['cat-2'] : []),
      sleep: async (ms: number) => {
        waited += ms;
        events[waited]?.();
      },
      at: (ms: number, act: () => void) => void (events[ms] = act),
    };
  };

  test('shows the id list after a slow library finishes loading', async () => {
    const lib = slowLibrary();
    const { screens, sent } = harness(lib.ids, STARTERS, lib.sleep);
    await pickAsync(screens[0], 'adopt');
    expect(titles(screens[1])).toEqual(['cat-2']);
    pick(screens[1], 'cat-2');
    expect(sent).toEqual(['adopt cat-2']);
  });

  test('opens nothing when the menu is dismissed during the wait', async () => {
    const lib = slowLibrary();
    const { screens, dismiss } = harness(lib.ids, STARTERS, lib.sleep);
    lib.at(1000, dismiss);
    await pickAsync(screens[0], 'adopt');
    expect(screens).toHaveLength(1);
  });

  test('shows only the row picked after the wait started', async () => {
    const lib = slowLibrary();
    const { screens } = harness(lib.ids, STARTERS, lib.sleep);
    lib.at(1000, () => pick(screens[0], 'add'));
    await pickAsync(screens[0], 'adopt');
    expect(screens).toHaveLength(2);
    expect(screens[1]).toMatchObject({ title: '/pet add [cat|duck|crab|dog]' });
  });

  test('sends the picked words once the last argument is chosen', () => {
    const { screens, sent } = harness(() => ['cat-2']);
    pick(screens[0], 'adopt');
    pick(screens[1], 'cat-2');
    expect(sent).toEqual(['adopt cat-2']);
  });
});

const pickAsync = async (screen: Screen | undefined, value: string) => {
  pick(screen, value);
  await Promise.resolve();
  await new Promise((done) => setTimeout(done, 0));
};

const pick = (screen: Screen | undefined, value: string) => {
  if (screen?.kind !== 'select') {
    throw new Error('no list on screen');
  }
  screen.pick(value);
};
