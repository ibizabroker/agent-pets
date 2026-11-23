import { describe, expect, test } from 'bun:test';
import { RESET_BACKGROUND, terminalBackground } from './terminalBackground';

const recorder = () => {
  const written: string[] = [];
  return { written, terminal: terminalBackground((text) => written.push(text)) };
};

describe('terminalBackground', () => {
  test('sets the default background to the theme colour once', () => {
    const { written, terminal } = recorder();
    terminal.paint([10, 10, 10]);
    terminal.paint([10, 10, 10]);
    expect(written).toEqual(['\x1b]11;rgb:0a/0a/0a\x1b\\']);
  });

  test('a theme change sets the new colour', () => {
    const { written, terminal } = recorder();
    terminal.paint([10, 10, 10]);
    terminal.paint([255, 128, 0]);
    expect(written.at(-1)).toBe('\x1b]11;rgb:ff/80/00\x1b\\');
  });

  test('reset restores the terminal default only after a set', () => {
    const { written, terminal } = recorder();
    terminal.reset();
    expect(written).toEqual([]);
    terminal.paint([10, 10, 10]);
    terminal.reset();
    terminal.reset();
    expect(written.slice(1)).toEqual([RESET_BACKGROUND]);
  });
});
