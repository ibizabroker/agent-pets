import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Window } from 'happy-dom';
import { LIBRARY_REGIONS, region } from './regions';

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

  test('it has every library region exactly once and region finds each', () => {
    const html = readFileSync(resolve(import.meta.dirname, '../../library/index.html'), 'utf8');
    const document = new Window().document;
    document.documentElement.innerHTML = html;
    for (const name of LIBRARY_REGIONS) {
      expect([name, html.split(`data-region="${name}"`).length - 1]).toEqual([name, 1]);
      expect(region(name, document as unknown as ParentNode).dataset.region).toBe(name);
    }
  });
});
