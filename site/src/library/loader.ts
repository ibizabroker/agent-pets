import { parseBlocks } from './blocks';
import type { Loader } from './card';

const fetchOk = async (url: string, signal: AbortSignal): Promise<Response> => {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`could not read ${url}`);
  }
  return response;
};

const fetchBlocks = async (url: string, signal: AbortSignal) => {
  const blocks = parseBlocks(await (await fetchOk(url, signal)).json());
  if (blocks === null) {
    throw new Error(`could not read ${url}`);
  }
  return blocks;
};

const fetchSheet = async (url: string, signal: AbortSignal) =>
  URL.createObjectURL(await (await fetchOk(url, signal)).blob());

export const fetchArt: Loader = (pet, signal) => ({
  blocks: fetchBlocks(pet.files.blocks, signal),
  sheetUrl: fetchSheet(pet.files.sheet, signal),
});
