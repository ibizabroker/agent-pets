import { findRegion } from '../shared/regions';

export const LIBRARY_REGIONS = ['search', 'chips', 'results', 'grid', 'starters'] as const;
export type LibraryRegionName = (typeof LIBRARY_REGIONS)[number];

export const region = (name: LibraryRegionName, root: ParentNode = document): HTMLElement =>
  findRegion(name, root);
