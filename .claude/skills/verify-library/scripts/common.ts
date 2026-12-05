import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const ROOT = resolve(import.meta.dir, '../../../..');
export const RUNS = join(tmpdir(), 'agent-pets-verify');
export const LIVE = 'https://ibizabroker.github.io/agent-pets/library/';

export type Status = 'ok' | 'FAIL' | 'warn' | 'pend';

let failures = 0;

export const report = (status: Status, text: string): void => {
  if (status === 'FAIL') {
    failures++;
  }
  console.log(`${status.padEnd(4)} ${text}`);
};

export const finish = (): never => process.exit(failures > 0 ? 1 : 0);

export const sha256 = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');

export const errorText = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? '';

export const git = (cwd: string, ...args: string[]) => {
  const result = Bun.spawnSync(
    [
      'git',
      '-c',
      'user.name=verify',
      '-c',
      'user.email=verify@local',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    { cwd },
  );
  return {
    ok: result.exitCode === 0,
    out: result.stdout.toString().trim(),
    err: result.stderr.toString().trim(),
  };
};

export const inRuns = (run: string): boolean => resolve(run).startsWith(`${RUNS}/`);

export const commandOf = (pid: number): string =>
  Bun.spawnSync(['ps', '-o', 'command=', '-p', String(pid)])
    .stdout.toString()
    .trim();
