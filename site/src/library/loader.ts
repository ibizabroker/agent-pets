import { parseBlocks } from './blocks';
import type { Loader } from './card';

const loadSheet = (url: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(url);
    image.onerror = () => reject(new Error(`could not load ${url}`));
    image.src = url;
  });

const fetchBlocks = async (url: string) => {
  const response = await fetch(url);
  const blocks = response.ok ? parseBlocks(await response.json()) : null;
  if (blocks === null) {
    throw new Error(`could not read ${url}`);
  }
  return blocks;
};

export const fetchArt: Loader = async (pet) => {
  const [blocks, sheetUrl] = await Promise.all([
    fetchBlocks(pet.files.blocks),
    loadSheet(pet.files.sheet),
  ]);
  return { sheetUrl, blocks };
};
