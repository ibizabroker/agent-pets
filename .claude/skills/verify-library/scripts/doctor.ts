import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseIndexJson } from '../../../../library/src/format';
import { errorText, git, LIVE, report, ROOT, RUNS } from './common';

const probe = async (label: string, base: string) => {
  try {
    const response = await fetch(`${base}index.json`, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      report('warn', `${label} ${base}index.json answered ${response.status}`);
      return;
    }
    const index = parseIndexJson(await response.json());
    report('ok', `${label} ${base}index.json parses, ${index.pets.length} pet(s)`);
  } catch (error) {
    report('warn', `${label} ${base}index.json: ${errorText(error)}`);
  }
};

export const doctor = async () => {
  const head = git(ROOT, 'rev-parse', 'HEAD').out;
  const branch = git(ROOT, 'branch', '--show-current').out;
  report('ok', `repo ${ROOT} at ${head} on ${branch || `(detached at ${head.slice(0, 7)})`}`);
  const main = git(ROOT, 'rev-parse', 'origin/main');
  if (main.ok) {
    const inHead = git(ROOT, 'merge-base', '--is-ancestor', 'origin/main', 'HEAD').ok;
    report(
      inHead ? 'ok' : 'warn',
      `origin/main ${main.out} ${inHead ? 'is in HEAD' : 'is not in HEAD'}`,
    );
  } else {
    report('warn', 'no origin/main ref, run git fetch origin');
  }
  const pinned = /bun-version:\s*(\S+)/.exec(
    readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8'),
  )?.[1];
  report(Bun.version === pinned ? 'ok' : 'warn', `bun ${Bun.version}, CI pins ${pinned}`);
  const installed = existsSync(join(ROOT, 'node_modules/@napi-rs/canvas'));
  report(
    installed ? 'ok' : 'FAIL',
    `dependencies ${installed ? 'installed' : 'missing, run bun install --frozen-lockfile'}`,
  );
  const scripts = JSON.parse(
    readFileSync(join(ROOT, 'library/package.json'), 'utf8'),
  ).scripts as Record<string, string>;
  for (const name of ['build', 'check', 'new', 'blocks', 'artifact']) {
    report(name in scripts ? 'ok' : 'FAIL', `bun run --cwd library ${name}`);
  }
  await probe('live', LIVE);
  for (const run of existsSync(RUNS) ? readdirSync(RUNS) : []) {
    if (existsSync(join(RUNS, run, 'serve.json'))) {
      report('warn', `run ${join(RUNS, run)} still has a server, clean it up when done`);
    }
  }
};
