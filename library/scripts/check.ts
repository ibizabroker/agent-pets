import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { FormatError, parseIndexJson, parseRetiredJson, type IndexJson } from '../src/format';
import { build, BuildError, type BuiltPet } from './build';
import { isolatedGitEnv } from './git-env';

export const LIVE_INDEX_URL = 'https://ibizabroker.github.io/agent-pets/library/index.json';

export type CheckOptions = {
  readonly petsDir: string;
  readonly retiredPath: string;
  readonly liveUrl: string;
  readonly base: string | null;
};

export type CheckResult = { readonly problems: string[]; readonly warnings: string[] };

const buildAll = async (petsDir: string, problems: string[]): Promise<BuiltPet[]> => {
  const out = mkdtempSync(join(tmpdir(), 'check-'));
  try {
    return await build(petsDir, out);
  } catch (error) {
    if (!(error instanceof BuildError)) {
      throw error;
    }
    problems.push(...error.message.split('\n'));
    return [];
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
};

const checkBlocks = (petsDir: string, built: readonly BuiltPet[], problems: string[]) => {
  for (const { index, blocks } of built) {
    if (blocks.sheetSha256 !== index.files.sheet.sha256) {
      problems.push(
        `${join(petsDir, index.id)}: the sheet changed since blocks.json was checked; check the blocks against the new frames, then run \`bun run blocks ${index.id}\` to re-confirm`,
      );
    }
  }
};

const fetchLive = async (url: string, warnings: string[]): Promise<IndexJson | null> => {
  const skip = (reason: string) => {
    warnings.push(`skipped the version check: ${url} ${reason}`);
    return null;
  };
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      return skip(`answered ${response.status}`);
    }
    return parseIndexJson(await response.json());
  } catch (error) {
    if (error instanceof Error) {
      return skip(`failed: ${error.message}`);
    }
    throw error;
  }
};

const checkVersions = (
  petsDir: string,
  built: readonly BuiltPet[],
  live: IndexJson,
  problems: string[],
) => {
  for (const { index } of built) {
    const before = live.pets.find((pet) => pet.id === index.id);
    if (
      before !== undefined &&
      before.version === index.version &&
      before.files.sheet.sha256 !== index.files.sheet.sha256
    ) {
      problems.push(
        `${join(petsDir, index.id)}: the sheet differs from the live one but version is still ${index.version}; bump version in pet.json`,
      );
    }
  }
};

const readRetired = (path: string, problems: string[]): ReadonlySet<string> => {
  try {
    return new Set(parseRetiredJson(JSON.parse(readFileSync(path, 'utf8'))).retired);
  } catch (error) {
    if (error instanceof FormatError || error instanceof SyntaxError) {
      problems.push(`${path}: ${error.message}`);
      return new Set();
    }
    throw error;
  }
};

const folders = (petsDir: string): string[] =>
  existsSync(petsDir)
    ? readdirSync(petsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];

const existingAncestor = (path: string): string => {
  let dir = resolve(path);
  while (!existsSync(dir)) {
    dir = dirname(dir);
  }
  return dir;
};

const foldersOn = (petsDir: string, base: string, problems: string[]): string[] => {
  const ancestor = existingAncestor(petsDir);
  const probe = realpathSync(ancestor);
  const top = Bun.spawnSync(['git', 'rev-parse', '--show-toplevel'], {
    cwd: probe,
    env: isolatedGitEnv(),
  });
  if (top.exitCode !== 0) {
    problems.push(`cannot list ${petsDir} on ${base}: ${top.stderr.toString().split('\n')[0]}`);
    return [];
  }
  const root = top.stdout.toString().trim();
  const prefix = relative(root, join(probe, relative(ancestor, resolve(petsDir))));
  const git = Bun.spawnSync(['git', 'ls-tree', '-d', '--name-only', base, '--', `${prefix}/`], {
    cwd: root,
    env: isolatedGitEnv(),
  });
  if (git.exitCode !== 0) {
    problems.push(`cannot list ${petsDir} on ${base}: ${git.stderr.toString().split('\n')[0]}`);
    return [];
  }
  return git.stdout
    .toString()
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => line.slice(prefix.length + 1));
};

const checkRetired = (options: CheckOptions, problems: string[]) => {
  const retired = readRetired(options.retiredPath, problems);
  const present = folders(options.petsDir);
  for (const id of present.filter((id) => retired.has(id))) {
    problems.push(
      `${join(options.petsDir, id)}: ${id} is in ${options.retiredPath}, and a retired id is never reused`,
    );
  }
  if (options.base === null) {
    return;
  }
  for (const id of foldersOn(options.petsDir, options.base, problems)) {
    if (!present.includes(id) && !retired.has(id)) {
      problems.push(
        `${join(options.petsDir, id)}: removed since ${options.base} without retiring it; add ${id} to ${options.retiredPath}`,
      );
    }
  }
};

const defaultBase = (): string | null => {
  const ref = process.env.GITHUB_BASE_REF;
  if (ref) {
    return `origin/${ref}`;
  }
  return process.env.GITHUB_EVENT_NAME === 'push' ? null : 'origin/main';
};

export const check = async (options: CheckOptions): Promise<CheckResult> => {
  const problems: string[] = [];
  const warnings: string[] = [];
  checkRetired(options, problems);
  const built = await buildAll(options.petsDir, problems);
  checkBlocks(options.petsDir, built, problems);
  const live = built.length > 0 ? await fetchLive(options.liveUrl, warnings) : null;
  if (live !== null) {
    checkVersions(options.petsDir, built, live, problems);
  }
  return { problems, warnings };
};

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      pets: { type: 'string', default: 'pets' },
      retired: { type: 'string', default: 'retired.json' },
      live: { type: 'string', default: LIVE_INDEX_URL },
      base: { type: 'string' },
    },
  });
  const { problems, warnings } = await check({
    petsDir: values.pets,
    retiredPath: values.retired,
    liveUrl: values.live,
    base: values.base ?? defaultBase(),
  });
  for (const warning of warnings) {
    console.warn(`warning: ${warning}`);
  }
  for (const problem of problems) {
    console.error(problem);
  }
  if (problems.length > 0) {
    process.exit(1);
  }
  console.log(`checked ${values.pets}`);
}
