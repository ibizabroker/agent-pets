import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { pet } from './fixtures';
import { fetchArt } from './loader';

const blocksJson = {
  format: 1,
  palette: { a: '#fff' },
  right: Object.fromEntries(
    ['walk', 'sit', 'sleep', 'play'].map((pose) => [
      pose,
      [{ glyphs: ['abcde', 'abcde'], fg: ['aaaaa', 'aaaaa'], bg: ['aaaaa', 'aaaaa'] }],
    ]),
  ),
};

const requests: { url: string; signal: AbortSignal | undefined }[] = [];

const answer = (ok = true) =>
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string, init?: RequestInit) => {
    requests.push({ url, signal: init?.signal ?? undefined });
    if (!ok) {
      return new Response('nope', { status: 404 });
    }
    return url.endsWith('.json')
      ? new Response(JSON.stringify(blocksJson))
      : new Response(new Blob(['png']));
  }) as unknown as typeof fetch);

afterEach(() => {
  requests.length = 0;
  (globalThis.fetch as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe('fetching the art of a card', () => {
  test('asks for the blocks and the sheet once each, with the abort signal', async () => {
    answer();
    const controller = new AbortController();
    const art = fetchArt(pet('cat', 1, 'Loaf'), controller.signal);
    await Promise.all([art.blocks, art.sheetUrl]);
    expect(requests.map((request) => request.url).sort()).toEqual([
      'pets/cat-1/blocks.json',
      'pets/cat-1/sheet.png',
    ]);
    expect(requests.every((request) => request.signal === controller.signal)).toBe(true);
  });

  test('rejects when a file is missing', async () => {
    answer(false);
    const art = fetchArt(pet('cat', 1, 'Loaf'), new AbortController().signal);
    const settled = await Promise.allSettled([art.blocks, art.sheetUrl]);
    expect(settled.map((result) => result.status)).toEqual(['rejected', 'rejected']);
  });
});
