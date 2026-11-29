import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const REPO = 'ibizabroker/agent-pets';
const WORKFLOW = 'publish.yml';
const ENVIRONMENT = 'npm';
const NPM_PACKAGES = ['harnesses/opencode', 'harnesses/kilo', 'harnesses/pi'];
const VERSIONED = [
  ...[...NPM_PACKAGES, 'harnesses/claude-code', 'packages/core', 'packages/opentui'].map(
    (dir) => `${dir}/package.json`,
  ),
  'harnesses/claude-code/.claude-plugin/plugin.json',
];
const VERSION_FIELD = /"version":\s*"([^"]*)"/;
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const run = (cmd: string[], cwd = ROOT) => {
  const { exitCode } = Bun.spawnSync(cmd, { cwd, stdio: ['inherit', 'inherit', 'inherit'] });
  if (exitCode !== 0) {
    fail(`failed: ${cmd.join(' ')}`);
  }
};

const versionOf = async (file: string) =>
  VERSION_FIELD.exec(await Bun.file(join(ROOT, file)).text())?.[1];

const npmPackage = async (dir: string) =>
  (await Bun.file(join(ROOT, dir, 'package.json')).json()) as { name: string; version: string };

const isPublished = ({ name, version }: { name: string; version: string }) =>
  Bun.spawnSync(['npm', 'view', `${name}@${version}`, 'version'], { cwd: ROOT })
    .stdout.toString()
    .trim() === version;

const setVersion = async (version: string | undefined) => {
  if (version === undefined || !SEMVER.test(version)) {
    fail('usage: release.ts version <x.y.z>');
  }
  for (const file of VERSIONED) {
    const path = join(ROOT, file);
    const text = await Bun.file(path).text();
    if (!VERSION_FIELD.test(text)) {
      fail(`${file} has no version field`);
    }
    await Bun.write(path, text.replace(VERSION_FIELD, `"version": "${version}"`));
    console.log(`${file} -> ${version}`);
  }
  run(['bun', 'install']);
};

const check = async (tag: string | undefined) => {
  const want = tag?.replace(/^v/, '');
  if (want === undefined || !SEMVER.test(want)) {
    fail('usage: release.ts check v<x.y.z>');
  }
  const wrong = [];
  for (const file of VERSIONED) {
    const found = await versionOf(file);
    if (found !== want) {
      wrong.push(`${file} is ${found ?? 'unversioned'}`);
    }
  }
  if (wrong.length > 0) {
    fail(`tag ${tag} wants ${want}, but:\n  ${wrong.join('\n  ')}`);
  }
  console.log(`every package is at ${want}`);
};

const publish = async (flag: string | undefined) => {
  const dryRun = flag === '--dry-run';
  for (const dir of NPM_PACKAGES) {
    const pkg = await npmPackage(dir);
    if (!dryRun && isPublished(pkg)) {
      console.log(`${pkg.name}@${pkg.version} is already on npm, skipping`);
      continue;
    }
    const out = mkdtempSync(join(tmpdir(), 'agent-pets-pack-'));
    run(['bun', 'pm', 'pack', '--destination', out, '--quiet'], join(ROOT, dir));
    const [tarball] = readdirSync(out).filter((file) => file.endsWith('.tgz'));
    if (tarball === undefined) {
      fail(`bun pm pack wrote no tarball for ${pkg.name}`);
    }
    run([
      'npm',
      'publish',
      join(out, tarball!),
      '--access',
      'public',
      ...(dryRun ? ['--dry-run'] : []),
    ]);
  }
};

const trust = async () => {
  for (const dir of NPM_PACKAGES) {
    const { name } = await npmPackage(dir);
    run([
      'npm',
      'trust',
      'github',
      name,
      '--file',
      WORKFLOW,
      '--repo',
      REPO,
      '--env',
      ENVIRONMENT,
      '--allow-publish',
      '--yes',
    ]);
    await Bun.sleep(2000);
  }
};

const COMMANDS: Record<string, (arg: string | undefined) => Promise<void>> = {
  version: setVersion,
  check,
  publish,
  trust,
};

const [command, arg] = process.argv.slice(2);
const action = command === undefined ? undefined : COMMANDS[command];
if (action === undefined) {
  fail('usage: release.ts version <x.y.z> | check v<x.y.z> | publish [--dry-run] | trust');
}
await action!(arg);
