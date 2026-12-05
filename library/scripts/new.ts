import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { FormatError, parsePetId, parseRetiredJson, parseSpecies, type PetId } from '../src/format';
import { DRAW_STUB, nextPetId, petTemplate, today } from '../src/new';

class UserError extends Error {}

const petFolders = async (root: string): Promise<PetId[]> => {
  const entries = await readdir(join(root, 'pets'), { withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => parsePetId(entry.name, `pets/${entry.name}`));
};

const retiredIds = async (root: string): Promise<readonly PetId[]> => {
  const text = await readFile(join(root, 'retired.json'), 'utf8').catch(
    (error: NodeJS.ErrnoException) => {
      throw error.code === 'ENOENT' ? new UserError('retired.json is missing') : error;
    },
  );
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new UserError(`retired.json: ${(error as SyntaxError).message}`);
  }
  try {
    return parseRetiredJson(json).retired;
  } catch (error) {
    throw error instanceof FormatError ? new UserError(`retired.json: ${error.message}`) : error;
  }
};

export const createPet = async (root: string, speciesArg: string, now: Date): Promise<PetId> => {
  const species = parseSpecies(speciesArg, 'species');
  const used = [...(await petFolders(root)), ...(await retiredIds(root))];
  const id = nextPetId(species, used);
  const dir = join(root, 'pets', id);
  await mkdir(join(root, 'pets'), { recursive: true }).catch((error: NodeJS.ErrnoException) => {
    throw error.code === 'EEXIST' ? new UserError('pets is not a folder') : error;
  });
  await mkdir(dir).catch((error: NodeJS.ErrnoException) => {
    throw error.code === 'EEXIST' ? new UserError(`pets/${id} already exists`) : error;
  });
  const pet = petTemplate(id, today(now));
  await writeFile(join(dir, 'pet.json'), `${JSON.stringify(pet, null, 2)}\n`);
  await writeFile(join(dir, 'draw.ts'), DRAW_STUB);
  return id;
};

if (import.meta.main) {
  const species = process.argv[2];
  if (process.argv.length !== 3 || species === undefined) {
    console.error('usage: bun run new <species>');
    process.exit(2);
  }
  try {
    console.log(await createPet(process.cwd(), species, new Date()));
  } catch (error) {
    if (error instanceof UserError || error instanceof FormatError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}
