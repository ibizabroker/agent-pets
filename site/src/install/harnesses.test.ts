import { describe, expect, test } from 'bun:test';
import { HARNESS_IDS } from '../shared/site';
import { INSTALLS } from './harnesses';

const repoJson = async (path: string): Promise<Record<string, unknown>> =>
  Bun.file(new URL(`../../../${path}`, import.meta.url)).json();

const HARNESS_DIRS = {
  opencode: 'opencode',
  pi: 'pi',
  'oh-my-pi': 'pi',
  kilo: 'kilo',
} as const;

describe('install record', () => {
  test('every harness has exactly one entry', () => {
    expect(Object.keys(INSTALLS).sort()).toEqual([...HARNESS_IDS].sort());
  });

  test('an unpublished harness carries no command', () => {
    for (const id of HARNESS_IDS) {
      const { install } = INSTALLS[id];
      if (install.status === 'coming-soon') {
        expect([id, Object.keys(install)]).toEqual([id, ['status']]);
      }
    }
  });

  test('a published command installs its own package', () => {
    for (const id of HARNESS_IDS) {
      const { install, packageName } = INSTALLS[id];
      if (install.status === 'published') {
        expect([id, install.command]).toEqual([id, expect.stringContaining(packageName)]);
      }
    }
  });

  test('Pi and oh-my-pi share one package', () => {
    expect(INSTALLS['oh-my-pi'].packageName).toBe(INSTALLS.pi.packageName);
  });

  test('npm package names match the harness workspaces', async () => {
    for (const [id, dir] of Object.entries(HARNESS_DIRS)) {
      const pkg = await repoJson(`harnesses/${dir}/package.json`);
      const named: unknown = INSTALLS[id as keyof typeof HARNESS_DIRS].packageName;
      expect([id, named]).toEqual([id, pkg.name]);
    }
  });

  test('the Claude Code plugin name matches the marketplace', async () => {
    const marketplace = (await repoJson('.claude-plugin/marketplace.json')) as {
      plugins: { name: string }[];
    };
    expect(marketplace.plugins.map((p) => p.name)).toContain(INSTALLS['claude-code'].packageName);
  });
});
