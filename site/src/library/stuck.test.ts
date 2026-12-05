import { describe, expect, test } from 'bun:test';
import { setup } from './testkit';
import { watchStuck } from './stuck';

type Callback = (
  entries: { isIntersecting: boolean; boundingClientRect: { top: number } }[],
) => void;

const mount = (withObserver = true) => {
  const kit = setup();
  let callback: Callback = () => {};
  if (!withObserver) {
    (kit.window as unknown as Record<string, unknown>).IntersectionObserver = undefined;
  } else {
    (kit.window as unknown as Record<string, unknown>).IntersectionObserver = class {
      constructor(cb: Callback) {
        callback = cb;
      }
      observe() {}
    };
  }
  const search = kit.slot('search');
  watchStuck(search);
  const scroll = (isIntersecting: boolean, top: number) =>
    callback([{ isIntersecting, boundingClientRect: { top } }]);
  return { ...kit, search, scroll };
};

describe('sticky search edge', () => {
  test('appears once the search scrolls under the top and goes away when it returns', () => {
    const { search, scroll } = mount();
    expect(search.hasAttribute('data-stuck')).toBe(false);
    scroll(false, -40);
    expect(search.hasAttribute('data-stuck')).toBe(true);
    scroll(true, 20);
    expect(search.hasAttribute('data-stuck')).toBe(false);
  });

  test('stays off when the marker is below the viewport', () => {
    const { search, scroll } = mount();
    scroll(false, 900);
    expect(search.hasAttribute('data-stuck')).toBe(false);
  });

  test('does nothing where IntersectionObserver is missing', () => {
    const { search } = mount(false);
    expect(search.previousElementSibling).toBeNull();
  });
});
