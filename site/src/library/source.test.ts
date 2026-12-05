import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { rawPet } from './fixtures';
import { problemNote, readCatalog } from './source';

const reply = (response: Response) => (async () => response) as unknown as typeof fetch;

describe('reading the library index', () => {
  test('returns the catalog for a good index', async () => {
    const body = JSON.stringify({ format: 1, pets: [rawPet('cat', 1, 'Loaf')] });
    const catalog = await readCatalog('./index.json', reply(new Response(body)));
    expect(catalog?.pets.map((pet) => pet.name)).toEqual(['Loaf']);
  });

  test('returns null for a failing response', async () => {
    expect(
      await readCatalog('./index.json', reply(new Response('{}', { status: 404 }))),
    ).toBeNull();
  });

  test('returns null for a body that is not JSON or not an index', async () => {
    expect(await readCatalog('./index.json', reply(new Response('<html>')))).toBeNull();
    expect(await readCatalog('./index.json', reply(new Response('{"format":9}')))).toBeNull();
  });

  test('returns null when the request itself fails', async () => {
    const offline = (async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    expect(await readCatalog('./index.json', offline)).toBeNull();
  });
});

describe('the note shown when the pets did not load', () => {
  test('is a short plain sentence', () => {
    const note = problemNote(new Window().document as unknown as Document);
    expect(note.textContent).toBe('The pets did not load. Reload the page to try again.');
  });
});
