import { describe, expect, test } from 'bun:test';
import { argStep, rootStep, waitForChoices } from './flow';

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
