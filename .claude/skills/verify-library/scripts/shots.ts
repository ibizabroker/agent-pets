import type { Subprocess } from 'bun';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { report } from './common';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

type Reply = { id?: number; result?: Record<string, unknown>; error?: { message: string } };

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const connect = async (profile: string) => {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let tries = 0; tries < 100 && !existsSync(portFile); tries++) {
    await sleep(100);
  }
  if (!existsSync(portFile)) {
    throw new Error('Chrome did not open a debugging port');
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as {
    type: string;
    webSocketDebuggerUrl: string;
  }[];
  const page = targets.find((target) => target.type === 'page');
  if (page === undefined) {
    throw new Error('Chrome has no page to drive');
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((open) => socket.addEventListener('open', open, { once: true }));
  let next = 0;
  const call = (method: string, params: object = {}) =>
    new Promise<Record<string, unknown>>((done, fail) => {
      const id = ++next;
      const listener = (event: MessageEvent) => {
        const reply = JSON.parse(String(event.data)) as Reply;
        if (reply.id === id) {
          socket.removeEventListener('message', listener);
          return reply.error ? fail(new Error(reply.error.message)) : done(reply.result ?? {});
        }
      };
      socket.addEventListener('message', listener);
      socket.send(JSON.stringify({ id, method, params }));
    });
  return { call, close: () => socket.close() };
};

const killGroup = (pid: number): void => {
  try {
    process.kill(-pid, 'SIGTERM');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') {
      throw error;
    }
  }
};

export const shots = async (
  url: string,
  out: string,
  count: number,
  everyMs: number,
  expression: string | undefined,
) => {
  if (!Number.isInteger(count) || count < 1) {
    report('FAIL', `--count must be a positive integer, got ${count}`);
    return;
  }
  if (!Number.isInteger(everyMs) || everyMs < 0) {
    report('FAIL', `--every must be a non-negative integer, got ${everyMs}`);
    return;
  }
  let profile: string | undefined;
  let chrome: Subprocess | undefined;
  try {
    if (!existsSync(CHROME)) {
      throw new Error(`Chrome not found at ${CHROME}`);
    }
    profile = mkdtempSync(join(tmpdir(), 'verify-chrome-'));
    chrome = Bun.spawn(
      [
        CHROME,
        '--headless',
        '--remote-debugging-port=0',
        `--user-data-dir=${profile}`,
        '--window-size=1280,700',
        'about:blank',
      ],
      { stdout: 'ignore', stderr: 'ignore', detached: true },
    );
    const browser = await connect(profile);
    const { errorText } = await browser.call('Page.navigate', { url });
    if (errorText !== undefined) {
      report('FAIL', `${url} did not load: ${String(errorText)}`);
      browser.close();
      return;
    }
    await sleep(1000);
    mkdirSync(out, { recursive: true });
    for (let n = 1; n <= count; n++) {
      if (n > 1) {
        await sleep(everyMs);
      }
      const { data } = await browser.call('Page.captureScreenshot', { format: 'png' });
      const path = join(out, `shot-${n}.png`);
      writeFileSync(path, Buffer.from(String(data), 'base64'));
      report('ok', `shot ${n} of ${count} at ${n === 1 ? 0 : everyMs * (n - 1)} ms: ${path}`);
      if (expression !== undefined) {
        const { result, exceptionDetails } = await browser.call('Runtime.evaluate', {
          expression,
          returnByValue: true,
        });
        if (exceptionDetails !== undefined) {
          const { text, exception } = exceptionDetails as {
            text: string;
            exception?: { description?: string };
          };
          report('FAIL', `eval ${n} threw: ${(exception?.description ?? text).split('\n')[0]}`);
          browser.close();
          return;
        }
        report('ok', `eval ${n}: ${JSON.stringify((result as { value?: unknown }).value)}`);
      }
    }
    browser.close();
  } finally {
    if (chrome !== undefined && chrome.exitCode === null && chrome.signalCode === null) {
      killGroup(chrome.pid);
      await chrome.exited;
    }
    if (profile !== undefined) {
      rmSync(profile, { recursive: true, force: true });
    }
  }
};
