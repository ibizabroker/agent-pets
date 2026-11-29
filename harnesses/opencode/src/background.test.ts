import { describe, expect, spyOn, test } from 'bun:test';
import { rendererBackground } from './background';

const setup = () => {
  const sent: string[] = [];
  const nativeSession = {
    open: true,
    write: (bytes: Uint8Array) => sent.push(new TextDecoder().decode(bytes)) > 0,
  };
  const stdout = spyOn(process.stdout, 'write').mockImplementation(() => true);
  const terminal = rendererBackground({ nativeSession } as never);
  const written = () => stdout.mock.calls.map(([chunk]) => String(chunk));
  return { nativeSession, sent, stdout, terminal, written };
};

describe('rendererBackground', () => {
  test('while the renderer session is open, the background joins its frame queue, never straight to stdout', () => {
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

  test('once the session is closing, the reset goes to stdout', () => {
    const { nativeSession, sent, stdout, terminal, written } = setup();
    try {
      terminal.paint([12, 10, 9]);
      nativeSession.open = false;
      terminal.reset();
      expect(sent).toEqual(['\x1b]11;rgb:0c/0a/09\x1b\\']);
      expect(written()).toEqual(['\x1b]111\x1b\\']);
    } finally {
      stdout.mockRestore();
    }
  });

  test('on an OpenCode renderer without a native session, it falls back to stdout', () => {
    const stdout = spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      rendererBackground({} as never).paint([12, 10, 9]);
      expect(stdout.mock.calls.map(([chunk]) => String(chunk))).toEqual([
        '\x1b]11;rgb:0c/0a/09\x1b\\',
      ]);
    } finally {
      stdout.mockRestore();
    }
  });
});
