import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { draftBlocks, type Rgba } from '../src/blocks-draft';
import {
  FormatError,
  PET_FILES,
  POSES,
  parseBlocksJson,
  parsePetJson,
  parseSha256,
  type BlockFrame,
  type BlockPoses,
  type BlocksJson,
  type Palette,
  type PetJson,
  type Pose,
  type Sha256,
} from '../src/format';
import { renderSheet, type DrawFn } from '../src/render';

export class BlocksError extends Error {
  override readonly name = 'BlocksError';
}

export type Mode = 'draft' | 'force' | 'confirm';

const readJson = <T>(path: string, parse: (json: unknown) => T): T => {
  try {
    return parse(JSON.parse(readFileSync(path, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new BlocksError(`${path} does not exist`);
    }
    if (error instanceof FormatError || error instanceof SyntaxError) {
      throw new BlocksError(`${path}: ${error.message}`);
    }
    throw error;
  }
};

const renderPet = async (dir: string, pet: PetJson): Promise<Buffer> => {
  const path = resolve(dir, 'draw.ts');
  const draw: unknown = (await import(path)).default;
  if (typeof draw !== 'function') {
    throw new BlocksError(`${path}: expected a default export function`);
  }
  return renderSheet(pet, draw as DrawFn);
};

export const decodePng = async (png: Buffer): Promise<Rgba> => {
  const image = await loadImage(png);
  const ctx = createCanvas(image.width, image.height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { width, height, data } = ctx.getImageData(0, 0, image.width, image.height);
  return { width, height, data: new Uint8Array(data.buffer) };
};

const rowsJson = (rows: readonly string[]): string =>
  `[${rows.map((row) => JSON.stringify(row)).join(', ')}]`;

const frameJson = (f: BlockFrame): string =>
  `{ "glyphs": ${rowsJson(f.glyphs)}, "fg": ${rowsJson(f.fg)}, "bg": ${rowsJson(f.bg)} }`;

const posesJson = (poses: BlockPoses): string => {
  const pose = (name: Pose) =>
    `    "${name}": [\n${poses[name].map((f) => `      ${frameJson(f)}`).join(',\n')}\n    ]`;
  return `{\n${POSES.map(pose).join(',\n')}\n  }`;
};

const ROOT = resolve(import.meta.dir, '..', '..');

export const OXFMT_BIN = join(ROOT, 'node_modules', '.bin', 'oxfmt');
export const OXFMT_CONFIG = join(ROOT, '.oxfmtrc.json');

export const oxfmt = (text: string, bin: string = OXFMT_BIN): string => {
  if (!existsSync(bin)) {
    throw new BlocksError(`${bin} is missing; run bun install`);
  }
  const result = Bun.spawnSync({
    cmd: [bin, '-c', OXFMT_CONFIG, `--stdin-filepath=${PET_FILES.blocks}`],
    stdin: Buffer.from(text),
  });
  if (result.exitCode !== 0) {
    throw new BlocksError(`oxfmt failed: ${result.stderr.toString().trim()}`);
  }
  return result.stdout.toString();
};

export const blocksText = (blocks: BlocksJson): string => {
  const palette = Object.entries(blocks.palette)
    .map(([key, color]) => `    ${JSON.stringify(key)}: ${JSON.stringify(color)}`)
    .join(',\n');
  const sides = blocks.left === undefined ? [] : [`  "left": ${posesJson(blocks.left)}`];
  return oxfmt(
    `{\n${[
      `  "format": ${blocks.format}`,
      `  "sheetSha256": "${blocks.sheetSha256}"`,
      `  "palette": {\n${palette}\n  }`,
      `  "right": ${posesJson(blocks.right)}`,
      ...sides,
    ].join(',\n')}\n}\n`,
  );
};

const SHA_FIELD = /("sheetSha256"\s*:\s*")[0-9a-f]{64}(")/;

export const runBlocks = async (petsDir: string, id: string, mode: Mode): Promise<BlocksJson> => {
  const dir = join(petsDir, id);
  const pet = readJson(join(dir, PET_FILES.pet), parsePetJson);
  const path = join(dir, PET_FILES.blocks);
  const png = await renderPet(dir, pet);
  const sha: Sha256 = parseSha256(createHash('sha256').update(png).digest('hex'), 'sheetSha256');
  const exists = existsSync(path);
  if (mode === 'confirm') {
    if (!exists) {
      throw new BlocksError(`${path} does not exist; run bun run blocks ${id} to draft it`);
    }
    const blocks = readJson(path, (json) => parseBlocksJson(json, pet));
    writeFileSync(path, readFileSync(path, 'utf8').replace(SHA_FIELD, `$1${sha}$2`));
    return { ...blocks, sheetSha256: sha };
  }
  if (exists && mode === 'draft') {
    throw new BlocksError(
      `${path} already exists; --confirm keeps it and records the current sheet, --force redrafts it`,
    );
  }
  const blocks = draftBlocks(await decodePng(png), pet, sha);
  writeFileSync(path, blocksText(blocks));
  return blocks;
};

const ansi = (code: number, color: string | null | undefined): string =>
  color
    ? `\x1b[${code};2;${[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(';')}m`
    : '';

const cellRow = (palette: Palette, frame: BlockFrame, row: number): string => {
  const fg = [...frame.fg[row]!];
  const bg = [...frame.bg[row]!];
  const cells = [...frame.glyphs[row]!].map(
    (glyph, i) => `${ansi(38, palette[fg[i]!])}${ansi(48, palette[bg[i]!])}${glyph}\x1b[0m`,
  );
  return cells.join('');
};

export const preview = (blocks: BlocksJson): string => {
  const sides = blocks.left === undefined ? [blocks.right] : [blocks.right, blocks.left];
  return sides
    .flatMap((poses) =>
      POSES.flatMap((pose) => [
        `${pose} (${poses[pose].length})`,
        ...[0, 1].map((row) =>
          poses[pose].map((frame) => cellRow(blocks.palette, frame, row)).join('  '),
        ),
      ]),
    )
    .join('\n');
};

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      force: { type: 'boolean', default: false },
      confirm: { type: 'boolean', default: false },
      preview: { type: 'boolean', default: false },
      pets: { type: 'string', default: 'pets' },
    },
  });
  const [id] = positionals;
  if (id === undefined || positionals.length > 1 || (values.force && values.confirm)) {
    console.error('usage: bun run blocks <id> [--force | --confirm] [--preview] [--pets dir]');
    process.exit(1);
  }
  const mode: Mode = values.force ? 'force' : values.confirm ? 'confirm' : 'draft';
  try {
    const blocks = await runBlocks(values.pets, id, mode);
    console.log(
      `${mode === 'confirm' ? 'confirmed' : 'drafted'} ${join(values.pets, id, PET_FILES.blocks)}`,
    );
    if (values.preview) {
      console.log(preview(blocks));
    }
  } catch (error) {
    if (error instanceof BlocksError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}
