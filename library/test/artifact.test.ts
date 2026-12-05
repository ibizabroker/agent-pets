import { afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { renderArtifact } from '../scripts/artifact';

const fixtures = join(import.meta.dir, 'fixtures', 'pets');
const catJson = readFileSync(join(fixtures, 'cat-1', 'pet.json'), 'utf8');
const catBlocks = readFileSync(join(fixtures, 'cat-1', 'blocks.json'), 'utf8');
const temps: string[] = [];

const temp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'artifact-test-'));
  temps.push(dir);
  return dir;
};

const petDir = (files: Record<string, string>): string => {
  const dir = join(temp(), 'cat-1');
  mkdirSync(dir);
  writeFileSync(join(dir, 'pet.json'), catJson);
  writeFileSync(join(dir, 'draw.ts'), 'export default () => {};\n');
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(dir, name), text);
  }
  return dir;
};

const petsDir = (ids: string[]): string[] => {
  const root = temp();
  return ids.map((id) => {
    const dir = join(root, id);
    mkdirSync(dir);
    writeFileSync(join(dir, 'pet.json'), JSON.stringify({ ...JSON.parse(catJson), id }));
    writeFileSync(
      join(dir, 'draw.ts'),
      `const mark = '${id}-mark';
export default () => mark;
`,
    );
    return dir;
  });
};

type Parsed = { tags: string[]; data: string; module: string };

const parse = (html: string): Parsed => {
  const parsed: Parsed = { tags: [], data: '', module: '' };
  let into: 'data' | 'module' | null = null;
  new HTMLRewriter()
    .on('*', {
      element: (element) => {
        parsed.tags.push(element.tagName);
        into = null;
        if (element.getAttribute('id') === 'pet-data') {
          into = 'data';
        }
        if (element.getAttribute('type') === 'module') {
          into = 'module';
        }
      },
      text: (chunk) => {
        if (into !== null) {
          parsed[into] += chunk.text;
        }
      },
    })
    .transform(html);
  return parsed;
};

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('renderArtifact', () => {
  test('writes one page holding the bundled draw function and the pet data', async () => {
    const html = await renderArtifact([join(fixtures, 'cat-1')]);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    const page = parse(html);
    expect(page.tags).toEqual([
      'html',
      'head',
      'meta',
      'meta',
      'title',
      'style',
      'body',
      'main',
      'script',
      'script',
    ]);
    expect(JSON.parse(page.data)).toEqual([
      { pet: JSON.parse(catJson), blocks: JSON.parse(catBlocks) },
    ]);
    expect(page.module).toContain('function drawSleepZs(');
    expect(page.module).toContain('function draw(c, pose, frame, facing)');
    expect(() => new Bun.Transpiler({ loader: 'js' }).scan(page.module)).not.toThrow();
  });

  test('keeps the page whole when draw code holds script and comment openers', async () => {
    const dir = petDir({
      'draw.ts':
        "const closer = '</script>';\nconst opener = '<!-- <script>';\nexport default () => closer + opener;\n",
    });
    const html = await renderArtifact([dir]);
    const plain = parse(await renderArtifact([petDir({})]));
    const page = parse(html);
    expect(page.tags).toEqual(plain.tags);
    expect(JSON.parse(page.data)).toEqual(JSON.parse(plain.data));
    expect(page.module).toContain('<\\/script>');
    expect(page.module).toContain('<\\!-- <script>');
    expect(() => new Bun.Transpiler({ loader: 'js' }).scan(page.module)).not.toThrow();
    expect(html.trimEnd().endsWith('</script>\n</body>\n</html>')).toBe(true);
  });

  test('makes no external requests', async () => {
    const html = await renderArtifact([join(fixtures, 'cat-1')]);
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/(?:src|href)\s*=/i);
    expect(html).not.toMatch(/@import|url\(/i);
  });

  test('leaves blocks out when the pet has no blocks.json yet', async () => {
    const page = parse(await renderArtifact([petDir({})]));
    expect(JSON.parse(page.data)).toEqual([{ pet: JSON.parse(catJson), blocks: null }]);
  });

  test('holds every named pet in the order given, each with its own draw', async () => {
    const page = parse(await renderArtifact(petsDir(['cat-3', 'cat-1', 'cat-2'])));
    expect(JSON.parse(page.data).map((entry: { pet: { id: string } }) => entry.pet.id)).toEqual([
      'cat-3',
      'cat-1',
      'cat-2',
    ]);
    for (const id of ['cat-1', 'cat-2', 'cat-3']) {
      expect(page.module).toContain(`"${id}-mark"`);
    }
    expect(() => new Bun.Transpiler({ loader: 'js' }).scan(page.module)).not.toThrow();
  });

  test('titles a page of several pets by their ids', async () => {
    const html = await renderArtifact(petsDir(['cat-2', 'cat-1']));
    expect(html).toContain('<title>Pets for review (cat-2, cat-1)</title>');
  });

  test('makes no external requests for several pets', async () => {
    const html = await renderArtifact(petsDir(['cat-1', 'cat-2']));
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toMatch(/(?:src|href)\s*=/i);
    expect(html).not.toMatch(/@import|url\(/i);
  });

  test('refuses an id named twice', async () => {
    const [dir] = petsDir(['cat-1']);
    await expect(renderArtifact([dir!, dir!])).rejects.toThrow('cat-1: named twice');
  });

  test('names the file of an invalid blocks.json', async () => {
    const dir = petDir({ 'blocks.json': '{"format": 2}' });
    await expect(renderArtifact([dir])).rejects.toThrow(
      `${join(dir, 'blocks.json')}: format: expected one of 1, got 2`,
    );
  });
});

describe('bun run artifact', () => {
  const run = (args: string[]) =>
    Bun.spawnSync(['bun', 'scripts/artifact.ts', ...args], { cwd: join(import.meta.dir, '..') });

  test('writes one page for every id named', () => {
    const out = join(temp(), 'review.html');
    const pets = dirname(petsDir(['cat-1', 'cat-2'])[0]!);
    const done = run(['cat-2', 'cat-1', '--pets', pets, '--out', out]);
    expect(done.exitCode).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain('<title>Pets for review (cat-2, cat-1)</title>');
  });

  test('fails in one line when any id is missing', () => {
    const pets = dirname(petsDir(['cat-1'])[0]!);
    const failed = run(['cat-1', 'frog-1', '--pets', pets]);
    expect(failed.exitCode).toBe(1);
    expect(failed.stderr.toString()).toBe(`${join(pets, 'frog-1')}: no such pet\n`);
  });

  test('fails in one line for a missing pet', () => {
    const failed = run(['frog-1', '--pets', fixtures]);
    expect(failed.exitCode).toBe(1);
    expect(failed.stderr.toString()).toBe(`${join(fixtures, 'frog-1')}: no such pet\n`);
  });
});
