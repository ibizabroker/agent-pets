import {
  BALL_PATH,
  framePath,
  type ArtManifest,
  type Facing,
  type PetKind,
  type Pose,
} from '@agent-pets/core';
import manifest from '../../../harnesses/claude-code/art/art.json';

const ART_DIR = '../../../harnesses/claude-code/art/';

const urls = import.meta.glob<string>('../../../harnesses/claude-code/art/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const ART = manifest as ArtManifest;

export const artUrl = (path: string): string => {
  const url = urls[ART_DIR + path];
  if (url === undefined) {
    throw new Error(`No shipped art at ${path}`);
  }
  return url;
};

export const frameUrl = (kind: PetKind, pose: Pose, facing: Facing, index: number): string =>
  artUrl(framePath(kind, pose, facing, index));

export const ballUrl = (): string => artUrl(BALL_PATH);
