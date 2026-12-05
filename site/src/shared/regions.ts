export const REGIONS = [
  'terminal',
  'harness-switcher',
  'draw-mode-toggle',
  'screen',
  'chips',
  'blocks-note',
  'install',
  'gallery',
  'footer',
] as const;
export type RegionName = (typeof REGIONS)[number];

export const findRegion = (name: string, root: ParentNode = document): HTMLElement => {
  const element = root.querySelector<HTMLElement>(`[data-region="${name}"]`);
  if (element === null) {
    throw new Error(`the page has no data-region="${name}"`);
  }
  return element;
};

export const region = (name: RegionName, root: ParentNode = document): HTMLElement =>
  findRegion(name, root);
