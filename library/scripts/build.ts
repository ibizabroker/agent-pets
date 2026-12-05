import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  FORMAT,
  FormatError,
  newestFirst,
  parseBlocksJson,
  parseIndexJson,
  parsePetJson,
  petFilePath,
  PET_FILES,
  sheetSize,
  type BlocksJson,
  type IndexJson,
  type IndexPet,
  type PetFile,
  type Sha256,
} from '../src/format';
import { renderSheet, renderThumb, type DrawFn } from '../src/render';

export class BuildError extends Error {
  override readonly name = 'BuildError';
}

export type BuiltPet = { readonly index: IndexPet; readonly blocks: BlocksJson };

const parsed = <T>(path: string, parse: () => T): T => {
  try {
    return parse();
  } catch (error) {
    if (error instanceof FormatError || error instanceof SyntaxError) {
      throw new BuildError(`${path}: ${error.message}`);
    }
    throw error;
  }
};

const message = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? '';

const importDraw = async (path: string): Promise<DrawFn> => {
  if (!existsSync(path)) {
    throw new BuildError(`${path}: missing`);
  }
  let draw: unknown;
  try {
    draw = (await import(path)).default;
  } catch (error) {
    throw new BuildError(`${path}: failed to load: ${message(error)}`);
  }
  if (typeof draw !== 'function') {
    throw new BuildError(`${path}: expected a default export function`);
  }
  return draw as DrawFn;
};

const rendered = (path: string, render: () => Buffer): Buffer => {
  try {
    return render();
  } catch (error) {
    throw new BuildError(`${path}: draw threw while rendering: ${message(error)}`);
  }
};

const sha256 = (bytes: Uint8Array): Sha256 =>
  createHash('sha256').update(bytes).digest('hex') as Sha256;

const buildPet = async (dir: string, outDir: string): Promise<BuiltPet> => {
  const petPath = join(dir, PET_FILES.pet);
  const petBytes = readFileSync(petPath);
  const pet = parsed(petPath, () => parsePetJson(JSON.parse(petBytes.toString('utf8'))));
  if (pet.id !== basename(dir)) {
    throw new BuildError(`${dir}: folder name does not match id ${pet.id}`);
  }
  const blocksPath = join(dir, PET_FILES.blocks);
  if (!existsSync(blocksPath)) {
    throw new BuildError(`${dir}: missing blocks.json, run \`bun run blocks ${pet.id}\``);
  }
  const blocksBytes = readFileSync(blocksPath);
  const blocks = parsed(blocksPath, () =>
    parseBlocksJson(JSON.parse(blocksBytes.toString('utf8')), pet),
  );
  const drawPath = resolve(dir, 'draw.ts');
  const draw = await importDraw(drawPath);
  const bytes: Record<PetFile, Buffer> = {
    pet: petBytes,
    sheet: rendered(drawPath, () => renderSheet(pet, draw)),
    blocks: blocksBytes,
    thumb: rendered(drawPath, () => renderThumb(draw)),
  };
  mkdirSync(join(outDir, 'pets', pet.id), { recursive: true });
  const file = (key: PetFile) => {
    const path = petFilePath(pet.id, key);
    writeFileSync(join(outDir, path), bytes[key]);
    return { path, bytes: bytes[key].length, sha256: sha256(bytes[key]) };
  };
  const entry = {
    id: pet.id,
    species: pet.species,
    name: pet.name,
    emoji: pet.emoji,
    version: pet.version,
    added: pet.added,
    sheet: sheetSize(pet),
    poses: pet.poses,
    files: { pet: file('pet'), sheet: file('sheet'), blocks: file('blocks'), thumb: file('thumb') },
  };
  const [index] = parsed(dir, () => parseIndexJson({ format: FORMAT, pets: [entry] }).pets);
  return { index: index!, blocks };
};

export const build = async (petsDir: string, outDir: string): Promise<BuiltPet[]> => {
  const dirs = existsSync(petsDir)
    ? readdirSync(petsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(petsDir, entry.name))
        .sort()
    : [];
  const built: BuiltPet[] = [];
  const problems: string[] = [];
  for (const dir of dirs) {
    try {
      built.push(await buildPet(dir, outDir));
    } catch (error) {
      if (!(error instanceof BuildError)) {
        throw error;
      }
      problems.push(error.message);
    }
  }
  if (problems.length > 0) {
    throw new BuildError(problems.join('\n'));
  }
  built.sort((a, b) => newestFirst(a.index, b.index));
  const index: IndexJson = parseIndexJson({ format: FORMAT, pets: built.map((pet) => pet.index) });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  return built;
};

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      pets: { type: 'string', default: 'pets' },
      out: { type: 'string', default: 'dist' },
    },
  });
  try {
    const pets = await build(values.pets, values.out);
    console.log(`built ${pets.length} pet(s) into ${values.out}`);
  } catch (error) {
    if (error instanceof BuildError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}
