import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build';
import { check, type CheckOptions } from '../scripts/check';
import { isolatedGitEnv } from '../scripts/git-env';
import { parseSha256, type IndexJson } from '../src/format';

const cat = join(import.meta.dir, 'fixtures', 'pets', 'cat-1');
const src = join(import.meta.dir, '..', 'src');
const sprites = join(import.meta.dir, '..', '..', 'packages', 'sprites', 'src');
const temps: string[] = [];
let live: unknown = null;
let fresh: IndexJson;
const server = Bun.serve({
  port: 0,
  fetch: () => (live === null ? new Response('not found', { status: 404 }) : Response.json(live)),
});
const liveUrl = `http://localhost:${server.port}/index.json`;

const liveCat = (version: number, sha256: string): IndexJson => {
  const [pet] = fresh.pets;
  const sheet = { ...pet!.files.sheet, sha256: parseSha256(sha256, 'sha256') };
  return { format: 1, pets: [{ ...pet!, version, files: { ...pet!.files, sheet } }] };
};

const edit = (path: string, from: string | RegExp, to: string) => {
  writeFileSync(path, readFileSync(path, 'utf8').replace(from, to));
};

const library = (): string => {
  const root = mkdtempSync(join(tmpdir(), 'check-test-'));
  temps.push(root);
  cpSync(cat, join(root, 'pets', 'cat-1'), { recursive: true });
  const draw = join(root, 'pets', 'cat-1', 'draw.ts');
  edit(draw, /'\.\.\/\.\.\/\.\.\/\.\.\/src/g, `'${src}`);
  edit(draw, /'@agent-pets\/sprites\/(ctx|draw)'/g, `'${sprites}/$1'`);
  retire(root, []);
  return root;
};

const retire = (root: string, ids: string[]) => {
  writeFileSync(join(root, 'retired.json'), JSON.stringify({ format: 1, retired: ids }));
};

const options = (root: string): CheckOptions => ({
  petsDir: join(root, 'pets'),
  retiredPath: join(root, 'retired.json'),
  liveUrl,
  base: null,
});

const run = (root: string, extra: Partial<CheckOptions> = {}) =>
  check({ ...options(root), ...extra });

const git = (root: string, ...args: string[]) => {
  const config = [
    '-c',
    'user.name=check',
    '-c',
    'user.email=check@test',
    '-c',
    'commit.gpgsign=false',
  ];
  expect(
    Bun.spawnSync(['git', ...config, ...args], { cwd: root, env: isolatedGitEnv() }).exitCode,
  ).toBe(0);
};

beforeAll(async () => {
  const out = mkdtempSync(join(tmpdir(), 'check-live-'));
  temps.push(out);
  await build(join(library(), 'pets'), out);
  fresh = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')) as IndexJson;
});

afterAll(() => {
  void server.stop(true);
});

afterEach(() => {
  live = null;
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('check', () => {
  test('passes the fixture cat when the live index matches it', async () => {
    live = fresh;
    expect(await run(library())).toEqual({ problems: [], warnings: [] });
  });

  test('warns and skips the version check when the live index is missing', async () => {
    expect(await run(library())).toEqual({
      problems: [],
      warnings: [`skipped the version check: ${liveUrl} answered 404`],
    });
  });

  test('warns and skips the version check when the live index is unreachable', async () => {
    const unreachable = 'http://localhost:1/index.json';
    const result = await run(library(), { liveUrl: unreachable });
    expect(result.problems).toEqual([]);
    expect(result.warnings).toEqual([
      expect.stringMatching(
        /^skipped the version check: http:\/\/localhost:1\/index.json failed: /,
      ),
    ]);
  });

  test('reports a changed sheet whose version was not bumped', async () => {
    const root = library();
    live = liveCat(1, 'f'.repeat(64));
    expect((await run(root)).problems).toEqual([
      `${join(root, 'pets', 'cat-1')}: the sheet differs from the live one but version is still 1; bump version in pet.json`,
    ]);
  });

  test('passes a changed sheet with a bumped version', async () => {
    live = liveCat(1, 'f'.repeat(64));
    const root = library();
    edit(join(root, 'pets', 'cat-1', 'pet.json'), '"version": 1', '"version": 2');
    expect((await run(root)).problems).toEqual([]);
  });

  test('reports a folder whose name is not its id', async () => {
    const root = library();
    renameSync(join(root, 'pets', 'cat-1'), join(root, 'pets', 'cat-2'));
    expect((await run(root)).problems).toEqual([
      `${join(root, 'pets', 'cat-2')}: folder name does not match id cat-1`,
    ]);
  });

  test('reports a blocks.json not checked against the current sheet', async () => {
    const root = library();
    edit(join(root, 'pets', 'cat-1', 'blocks.json'), /"[0-9a-f]{64}"/, `"${'0'.repeat(64)}"`);
    expect((await run(root)).problems).toEqual([
      `${join(root, 'pets', 'cat-1')}: the sheet changed since blocks.json was checked; check the blocks against the new frames, then run \`bun run blocks cat-1\` to re-confirm`,
    ]);
  });

  test('reports a pet folder whose id is retired', async () => {
    const root = library();
    retire(root, ['cat-1']);
    expect((await run(root)).problems).toEqual([
      `${join(root, 'pets', 'cat-1')}: cat-1 is in ${join(root, 'retired.json')}, and a retired id is never reused`,
    ]);
  });

  test('reports a pet folder removed since the base without retiring it', async () => {
    const root = library();
    cpSync(join(root, 'pets', 'cat-1'), join(root, 'pets', 'cat-2'), { recursive: true });
    git(root, 'init', '-q');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'base');
    rmSync(join(root, 'pets', 'cat-2'), { recursive: true });
    expect((await run(root, { base: 'HEAD' })).problems).toEqual([
      `${join(root, 'pets', 'cat-2')}: removed since HEAD without retiring it; add cat-2 to ${join(root, 'retired.json')}`,
    ]);
    retire(root, ['cat-2']);
    expect((await run(root, { base: 'HEAD' })).problems).toEqual([]);
  });

  test('lists the base from a library folder below the repo root', async () => {
    const root = library();
    const nested = join(root, 'library');
    mkdirSync(nested);
    renameSync(join(root, 'pets'), join(nested, 'pets'));
    renameSync(join(root, 'retired.json'), join(nested, 'retired.json'));
    cpSync(join(nested, 'pets', 'cat-1'), join(nested, 'pets', 'cat-2'), { recursive: true });
    git(root, 'init', '-q');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'base');
    rmSync(join(nested, 'pets', 'cat-2'), { recursive: true });
    const scoped = {
      petsDir: join(nested, 'pets'),
      retiredPath: join(nested, 'retired.json'),
      base: 'HEAD',
    };
    expect((await run(root, scoped)).problems).toEqual([
      `${join(nested, 'pets', 'cat-2')}: removed since HEAD without retiring it; add cat-2 to ${join(nested, 'retired.json')}`,
    ]);
  });

  test('reports a base it cannot list', async () => {
    const root = library();
    expect((await run(root, { base: 'origin/main' })).problems).toEqual([
      expect.stringMatching(/^cannot list \S+\/pets on origin\/main: fatal: /),
    ]);
  });
});
