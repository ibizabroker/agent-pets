import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePetJson } from '../src/format';

const repo = join(import.meta.dir, '..', '..');
const script = join(import.meta.dir, 'new.ts');
let root = '';

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'new-pet-'));
  await writeFile(join(root, 'retired.json'), '{ "format": 1, "retired": [] }');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const run = async (...args: string[]) => {
  const proc = Bun.spawn(['bun', 'run', script, ...args], {
    cwd: root,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout: stdout.trim(), stderr, code };
};

test('creates frog-1 then frog-2 with a valid pet.json and a draw stub', async () => {
  expect((await run('frog')).stdout).toBe('frog-1');
  expect((await run('frog')).stdout).toBe('frog-2');
  expect((await readdir(join(root, 'pets'))).sort()).toEqual(['frog-1', 'frog-2']);
  const pet = parsePetJson(JSON.parse(await readFile(join(root, 'pets/frog-2/pet.json'), 'utf8')));
  expect(String(pet.id)).toBe('frog-2');
  expect(pet.name).toBe('Frog');
  expect(pet.version).toBe(1);
  expect(await readFile(join(root, 'pets/frog-2/draw.ts'), 'utf8')).toContain(
    'export default function draw(',
  );
});

test('generates files that oxfmt accepts as they are', async () => {
  await run('frog');
  const formatter = Bun.spawn(
    [
      join(repo, 'node_modules/.bin/oxfmt'),
      '--check',
      '-c',
      join(repo, '.oxfmtrc.json'),
      'pets/frog-1/draw.ts',
      'pets/frog-1/pet.json',
    ],
    { cwd: root, stdout: 'pipe', stderr: 'pipe' },
  );
  expect(await formatter.exited).toBe(0);
});

test('goes above a retired id', async () => {
  await writeFile(join(root, 'retired.json'), '{ "format": 1, "retired": ["frog-5"] }');
  expect((await run('frog')).stdout).toBe('frog-6');
});

test('rejects a bad species and creates nothing', async () => {
  const result = await run('Frog2');
  expect(result.code).toBe(1);
  expect(result.stderr).toContain('species');
  expect(await readdir(root)).toEqual(['retired.json']);
});

test('requires retired.json', async () => {
  await rm(join(root, 'retired.json'));
  const result = await run('frog');
  expect(result.code).toBe(1);
  expect(result.stderr).toContain('retired.json is missing');
  expect(await readdir(root)).toEqual([]);
});

test('rejects a malformed retired.json', async () => {
  await writeFile(join(root, 'retired.json'), '{ "format": 1, "retired": ["frog-1", "frog-1"] }');
  const result = await run('frog');
  expect(result.code).toBe(1);
  expect(result.stderr).toStartWith('error: retired.json: ');
  expect(result.stderr).toContain('listed twice');
});

test('never overwrites an existing folder', async () => {
  await mkdir(join(root, 'pets/frog-1'), { recursive: true });
  await writeFile(join(root, 'pets/frog-1/pet.json'), 'keep');
  expect((await run('frog')).stdout).toBe('frog-2');
  expect(await readFile(join(root, 'pets/frog-1/pet.json'), 'utf8')).toBe('keep');
});

test('reports a plain file at the pet path in one line', async () => {
  await mkdir(join(root, 'pets'));
  await writeFile(join(root, 'pets/frog-1'), 'keep');
  const result = await run('frog');
  expect(result.code).toBe(1);
  expect(result.stderr.trim()).toBe('error: pets/frog-1 already exists');
  expect(await readFile(join(root, 'pets/frog-1'), 'utf8')).toBe('keep');
});

test('prefixes a retired.json parse error with the file name', async () => {
  await writeFile(join(root, 'retired.json'), '{ "format": 1, ');
  const result = await run('frog');
  expect(result.code).toBe(1);
  expect(result.stderr).toStartWith('error: retired.json: ');
  expect(result.stderr.trim().split('\n')).toHaveLength(1);
  expect(await readdir(root)).toEqual(['retired.json']);
});

test('reports a plain file at pets in one line', async () => {
  await writeFile(join(root, 'pets'), 'keep');
  const result = await run('frog');
  expect(result.code).toBe(1);
  expect(result.stderr.trim()).toBe('error: pets is not a folder');
  expect(await readFile(join(root, 'pets'), 'utf8')).toBe('keep');
});
