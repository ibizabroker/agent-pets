import { describe, expect, spyOn, test } from 'bun:test';
import { rendererBackground } from './background';

const setup = () => {
  const sent: string[] = [];
  const renderer = { isDestroyed: false, writeOut: (text: string) => sent.push(text) };
  const stdout = spyOn(process.stdout, 'write').mockImplementation(() => true);
  const terminal = rendererBackground(renderer as never);
  const written = () => stdout.mock.calls.map(([chunk]) => String(chunk));
  return { renderer, sent, stdout, terminal, written };
};

describe('rendererBackground', () => {
  test('while the renderer runs, the background goes out through it, never straight to stdout', () => {
    const { sent, stdout, terminal, written } = setup();
    try {
      terminal.paint([12, 10, 9]);
      terminal.reset();
      expect(sent).toEqual(['\x1b]11;rgb:0c/0a/09\x1b\\', '\x1b]111\x1b\\']);
      expect(written()).toEqual([]);
    } finally {
      stdout.mockRestore();
    }
  });

  test('once the renderer is destroyed, the reset goes to stdout', () => {
    const { renderer, sent, stdout, terminal, written } = setup();
    try {
      terminal.paint([12, 10, 9]);
      renderer.isDestroyed = true;
      terminal.reset();
      expect(sent).toEqual(['\x1b]11;rgb:0c/0a/09\x1b\\']);
      expect(written()).toEqual(['\x1b]111\x1b\\']);
    } finally {
      stdout.mockRestore();
    }
  });
});
