import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Window } from 'happy-dom';

const footerOf = (file: string): string => {
  const html = readFileSync(resolve(import.meta.dirname, file), 'utf8');
  const document = new Window().document;
  document.documentElement.innerHTML = html;
  return document.querySelector('footer')!.outerHTML.replace(/\s+/g, ' ');
};

describe('library page', () => {
  test('its footer is the home page footer', () => {
    expect(footerOf('../../library/index.html')).toBe(footerOf('../../index.html'));
  });

  test('the heading colours its last word with the accent', () => {
    const html = readFileSync(resolve(import.meta.dirname, '../../library/index.html'), 'utf8');
    const document = new Window().document;
    document.documentElement.innerHTML = html;
    const title = document.querySelector('h1')!;
    expect(title.textContent).toBe('Adopt a pet.');
    expect(title.querySelector('.library-accent')!.textContent).toBe('pet.');
  });
});
