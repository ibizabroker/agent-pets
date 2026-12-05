import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { createAdopt } from './adopt';
import { pet } from './fixtures';

const open = (writeText: (text: string) => Promise<void>) => {
  const window = new Window();
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText } });
  const document = window.document as unknown as Document;
  const adopt = createAdopt(document);
  const toast = document.querySelector<HTMLElement>('.lib-toast')!;
  return { adopt, toast, document };
};

describe('adopting a pet', () => {
  test('copies the adopt command for that pet', async () => {
    const copied: string[] = [];
    const { adopt } = open(async (text) => {
      copied.push(text);
    });
    await adopt(pet('cat', 7, 'Loaf'));
    expect(copied).toEqual(['/pet adopt cat-7']);
  });

  test('announces the copy in a status region without showing the id', async () => {
    const { adopt, toast } = open(async () => {});
    expect(toast.getAttribute('role')).toBe('status');
    expect(toast.textContent).toBe('');
    expect(await adopt(pet('cat', 7, 'Loaf'))).toBe(true);
    expect(toast.textContent).toBe('Copied. Paste it into your agent.');
    expect(toast.dataset.open).toBe('true');
    expect(toast.textContent).not.toContain('cat-7');
  });

  test('offers the command in a selected text field when the copy is blocked', async () => {
    const { adopt, toast, document } = open(() => Promise.reject(new Error('denied')));
    expect(await adopt(pet('cat', 7, 'Loaf'))).toBe(false);
    const field = toast.querySelector<HTMLInputElement>('input')!;
    expect(field.value).toBe('/pet adopt cat-7');
    expect(field.readOnly).toBe(true);
    expect(document.activeElement).toBe(field);
    expect(toast.textContent).toContain('blocked the copy');
  });

  test('closes the fallback with Dismiss', async () => {
    const { adopt, toast } = open(() => Promise.reject(new Error('denied')));
    await adopt(pet('cat', 7, 'Loaf'));
    toast.querySelector<HTMLButtonElement>('button')!.click();
    expect(toast.dataset.open).toBe('false');
    expect(toast.querySelector('input')).toBeNull();
  });

  test('a later copy replaces the fallback', async () => {
    let allowed = false;
    const { adopt, toast } = open(async () => {
      if (!allowed) {
        throw new Error('denied');
      }
    });
    await adopt(pet('cat', 7, 'Loaf'));
    allowed = true;
    await adopt(pet('cat', 7, 'Loaf'));
    expect(toast.querySelector('input')).toBeNull();
    expect(toast.textContent).toBe('Copied. Paste it into your agent.');
  });
});
