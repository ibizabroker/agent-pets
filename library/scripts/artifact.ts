import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { ArtifactData } from '../src/artifact/page';
import { FormatError, PET_FILES, parseBlocksJson, parsePetJson } from '../src/format';

export class ArtifactError extends Error {
  override readonly name = 'ArtifactError';
}

const PAGE = join(import.meta.dir, '..', 'src', 'artifact');

const readJson = <T>(path: string, parse: (json: unknown) => T): T => {
  try {
    return parse(JSON.parse(readFileSync(path, 'utf8')));
  } catch (error) {
    if (error instanceof FormatError || error instanceof SyntaxError) {
      throw new ArtifactError(`${path}: ${error.message}`);
    }
    throw error;
  }
};

const readData = (dir: string): ArtifactData => {
  const pet = readJson(join(dir, PET_FILES.pet), parsePetJson);
  const blocksPath = join(dir, PET_FILES.blocks);
  const blocks = existsSync(blocksPath)
    ? readJson(blocksPath, (json) => parseBlocksJson(json, pet))
    : null;
  return { pet, blocks };
};

const DRAW_PREFIX = '@pet/draw/';

const drawsModule = (ids: readonly string[]): string =>
  [
    ...ids.map((id, i) => `import draw${i} from ${JSON.stringify(DRAW_PREFIX + id)};`),
    `export default { ${ids.map((id, i) => `${JSON.stringify(id)}: draw${i}`).join(', ')} };`,
  ].join('\n');

const bundle = async (drawPaths: ReadonlyMap<string, string>): Promise<string> => {
  const result = await Bun.build({
    entrypoints: [join(PAGE, 'page.ts')],
    target: 'browser',
    format: 'esm',
    throw: false,
    plugins: [
      {
        name: 'pet-draw',
        setup: (build) => {
          build.onResolve({ filter: /^@pet\/draw\/.+$/ }, ({ path }) => ({
            path: drawPaths.get(path.slice(DRAW_PREFIX.length))!,
          }));
          build.onResolve({ filter: /^@pet\/draws$/ }, ({ path }) => ({
            path,
            namespace: 'pet-draws',
          }));
          build.onLoad({ filter: /.*/, namespace: 'pet-draws' }, () => ({
            contents: drawsModule([...drawPaths.keys()]),
            loader: 'js',
          }));
        },
      },
    ],
  });
  const [output] = result.outputs;
  if (!result.success || output === undefined) {
    const reason = result.logs.map((log) => String(log)).join('; ');
    throw new ArtifactError(`${[...drawPaths.values()].join(', ')}: does not bundle: ${reason}`);
  }
  return output.text();
};

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

const inScript = (text: string): string => text.replace(/<(\/script|!--)/gi, '<\\$1');

const pageTitle = (pets: readonly ArtifactData[]): string => {
  const [only] = pets;
  return only !== undefined && pets.length === 1
    ? `${only.pet.emoji} ${only.pet.name} (${only.pet.id}) for review`
    : `Pets for review (${pets.map(({ pet }) => pet.id).join(', ')})`;
};

export const renderArtifact = async (dirs: readonly string[]): Promise<string> => {
  const pets = dirs.map((dir) => {
    if (!existsSync(join(dir, PET_FILES.pet))) {
      throw new ArtifactError(`${dir}: no such pet`);
    }
    return { data: readData(dir), draw: resolve(dir, 'draw.ts') };
  });
  const ids = pets.map(({ data }) => data.pet.id);
  const repeated = ids.find((id, i) => ids.indexOf(id) !== i);
  if (repeated !== undefined) {
    throw new ArtifactError(`${repeated}: named twice`);
  }
  const js = await bundle(new Map(pets.map(({ data, draw }) => [data.pet.id, draw])));
  const css = readFileSync(join(PAGE, 'page.css'), 'utf8');
  const all = pets.map(({ data }) => data);
  const json = JSON.stringify(all).replace(/</g, '\\u003c');
  const title = escapeHtml(pageTitle(all));
  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${title}</title>`,
    `<style>\n${css}</style>`,
    '</head>',
    '<body>',
    '<main id="app"></main>',
    `<script type="application/json" id="pet-data">${json}</script>`,
    `<script type="module">\n${inScript(js)}</script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
};

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      pets: { type: 'string', default: 'pets' },
      out: { type: 'string' },
    },
  });
  const [first] = positionals;
  if (first === undefined) {
    console.error('usage: bun run artifact <id> [<id> ...] [--pets dir] [--out file]');
    process.exit(1);
  }
  const name = positionals.length === 1 ? first : 'review';
  const out = values.out ?? join('dist', 'artifact', `${name}.html`);
  try {
    const html = await renderArtifact(positionals.map((id) => join(values.pets, id)));
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
    console.log(`wrote ${out} (${Buffer.byteLength(html)} bytes)`);
  } catch (error) {
    if (error instanceof ArtifactError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}
