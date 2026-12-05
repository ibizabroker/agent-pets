import { describe, expect, test } from 'bun:test';
import { mountSearch } from './search';
import { setup } from './testkit';

const mount = (initial = '') => {
  const kit = setup();
  const container = kit.slot('search');
  const typed: string[] = [];
  const box = mountSearch(container, initial, (value) => typed.push(value));
  const input = container.querySelector<HTMLInputElement>('input')!;
  const clear = container.querySelector<HTMLButtonElement>('.search-clear')!;
  return { ...kit, container, box, input, clear, typed };
};

describe('search box', () => {
  test('is a labelled search field that starts with the query from the address', () => {
    const { container, input } = mount('fox');
    expect(input.type).toBe('search');
    expect(input.value).toBe('fox');
    expect(container.querySelector('label')!.getAttribute('for')).toBe(input.id);
    expect(input.placeholder).toBe('Search by name or kind');
  });

  test('reports each keystroke', () => {
    const { input, type, typed } = mount();
    type(input, 'b');
    type(input, 'bu');
    expect(typed).toEqual(['b', 'bu']);
  });

  test('shows the clear button only while there is text', () => {
    const { input, clear, type } = mount();
    expect(clear.hidden).toBe(true);
    type(input, 'cat');
    expect(clear.hidden).toBe(false);
  });

  test('Escape empties the field and tells the page', () => {
    const { input, key, type, typed } = mount();
    type(input, 'cat');
    key(input, 'Escape');
    expect(input.value).toBe('');
    expect(typed.at(-1)).toBe('');
  });

  test('the clear button empties the field and keeps focus in it', () => {
    const { input, clear, click, type, document } = mount();
    type(input, 'cat');
    click(clear);
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });
});
