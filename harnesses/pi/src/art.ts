import { fileURLToPath } from 'node:url';
import type { ArtManifest } from '@agent-pets/core';
import manifest from '../art/art.json';

export const ART = manifest as ArtManifest;
export const ART_DIR = fileURLToPath(new URL('../art', import.meta.url));
