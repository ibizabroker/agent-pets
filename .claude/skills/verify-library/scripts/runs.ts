import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { commandOf, git, inRuns, report, ROOT, RUNS } from './common';

export const setup = (id: string | undefined) => {
  const run = join(RUNS, id ?? new Date().toISOString().replace(/[:.]/g, '-'));
  if (existsSync(run)) {
    report('FAIL', `${run} already exists, pick another --run`);
    return;
  }
  const work = join(run, 'work');
  mkdirSync(join(run, 'evidence'), { recursive: true });
  cpSync(join(ROOT, 'library/test/fixtures/pets'), join(work, 'pets'), { recursive: true });
  for (const pet of readdirSync(join(work, 'pets'))) {
    const draw = join(work, 'pets', pet, 'draw.ts');
    if (existsSync(draw)) {
      writeFileSync(
        draw,
        readFileSync(draw, 'utf8')
          .replace(/(['"])(?:\.\.\/)+src\//g, `$1${ROOT}/library/src/`)
          .replace(
            /(['"])@agent-pets\/sprites\/(\w+)\1/g,
            `$1${ROOT}/packages/sprites/src/$2.ts$1`,
          ),
      );
    }
  }
  cpSync(join(ROOT, 'library/retired.json'), join(work, 'retired.json'));
  const init = git(work, 'init', '-q');
  const commit =
    init.ok && git(work, 'add', '-A').ok ? git(work, 'commit', '-q', '-m', 'library') : init;
  report(
    commit.ok ? 'ok' : 'FAIL',
    `scratch library ${work} ${commit.ok ? 'committed as HEAD' : commit.err}`,
  );
  report('ok', `pets ${readdirSync(join(work, 'pets')).join(', ')}`);
  console.log(`run ${run}`);
};

type Served = { pid: number; command: string; url: string; root: string };

const served = (run: string): Served | undefined => {
  const serveFile = join(run, 'serve.json');
  return existsSync(serveFile)
    ? (JSON.parse(readFileSync(serveFile, 'utf8')) as Served)
    : undefined;
};

const stopServer = (run: string) => {
  const found = served(run);
  if (found === undefined) {
    return;
  }
  const { pid, command } = found;
  const running = commandOf(pid);
  if (command !== '' && running === command) {
    process.kill(pid);
    report('ok', `stopped server pid ${pid}`);
  } else if (running === '') {
    report('ok', `server pid ${pid} already gone`);
  } else {
    report('ok', `pid ${pid} is not this run's server, left it running`);
  }
  rmSync(join(run, 'serve.json'));
};

export const stop = (run: string | undefined) => {
  if (run === undefined || !inRuns(run)) {
    report('FAIL', `${run} is not a run under ${RUNS}, refusing to stop its server`);
    return;
  }
  if (served(run) === undefined) {
    report('ok', `${run} has no server to stop`);
    return;
  }
  stopServer(run);
};

export const cleanup = (run: string | undefined) => {
  if (run === undefined || !inRuns(run)) {
    report('FAIL', `${run} is not a run under ${RUNS}, refusing to clean it`);
    return;
  }
  stopServer(run);
  for (const folder of ['work', 'site']) {
    rmSync(join(run, folder), { recursive: true, force: true });
    report('ok', `removed ${join(run, folder)}`);
  }
  const evidence = join(run, 'evidence');
  const kept = existsSync(evidence) ? readdirSync(evidence, { recursive: true }).length : 0;
  report(kept > 0 ? 'ok' : 'warn', `evidence kept at ${evidence} (${kept} entries)`);
};

export const serve = (dir: string, run: string): boolean => {
  if (!inRuns(run)) {
    report('FAIL', `${run} is not a run under ${RUNS}, refusing to serve for it`);
    return false;
  }
  const running = served(run);
  if (
    running !== undefined &&
    running.command !== '' &&
    commandOf(running.pid) === running.command
  ) {
    report('FAIL', `${run} already serves ${running.url} (pid ${running.pid}), stop it first`);
    return false;
  }
  const root = resolve(dir);
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: async (request) => {
      const path = decodeURIComponent(new URL(request.url).pathname);
      const file = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
      if (!file.startsWith(`${root}/`)) {
        return new Response('forbidden', { status: 403 });
      }
      const body = Bun.file(file);
      return (await body.exists())
        ? new Response(body)
        : new Response('not found', { status: 404 });
    },
  });
  const url = `http://127.0.0.1:${server.port}/`;
  const command = commandOf(process.pid);
  writeFileSync(join(run, 'serve.json'), JSON.stringify({ pid: process.pid, command, url, root }));
  console.log(`serving ${root} at ${url}`);
  return true;
};
