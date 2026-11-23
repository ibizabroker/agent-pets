import type { Rgb } from '@agent-pets/core';

const hex = (n: number) => n.toString(16).padStart(2, '0');

export const setBackground = (rgb: Rgb) => `\x1b]11;rgb:${rgb.map(hex).join('/')}\x1b\\`;

export const RESET_BACKGROUND = '\x1b]111\x1b\\';

export const terminalBackground = (write: (text: string) => void) => {
  let current: string | null = null;
  const paint = (rgb: Rgb | null) => {
    const next = rgb ? setBackground(rgb) : null;
    if (next !== current) {
      write(next ?? RESET_BACKGROUND);
      current = next;
    }
  };
  return { paint, reset: () => paint(null) };
};
