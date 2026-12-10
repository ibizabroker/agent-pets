import { describe, expect, test } from 'bun:test';
import { argStep, rootStep } from './flow';

const sub = (name: string) => {
  const found = rootStep().options.find((row) => row.value.name === name);
  if (found === undefined) {
    throw new Error(`no ${name} row`);
  }
  return found.value;
};

describe('kilo /pet menu', () => {
  test('lists adopt and unadopt with their id argument', () => {
    const titles = rootStep().options.map((row) => row.title);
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
});
