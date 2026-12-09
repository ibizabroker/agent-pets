import { CELL_ART, mirrorFrame } from './cells';
import type { Pack, PoseCells, Species } from './pack';
import { KIND_EMOJI, PET_KINDS, type PetKind, type Pose, type PoseFrames } from './types';
import { WALK_SPEED } from './world';

const SIT = { count: 12, fps: 4 };
const SLEEP = { count: 6, fps: 1.9 };

export const STARTER_POSES: Readonly<Record<PetKind, Readonly<Record<Pose, PoseFrames>>>> = {
  cat: { walk: { count: 6, fps: 10.2 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  duck: { walk: { count: 6, fps: 8.4 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  crab: { walk: { count: 4, fps: 8.8 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  dog: { walk: { count: 6, fps: 12 }, sit: SIT, sleep: SLEEP, play: { count: 16, fps: 20 } },
};

export const mapPoses = <A, B>(
  source: Readonly<Record<Pose, A>>,
  convert: (value: A, pose: Pose) => B,
): Record<Pose, B> => ({
  walk: convert(source.walk, 'walk'),
  sit: convert(source.sit, 'sit'),
  sleep: convert(source.sleep, 'sleep'),
  play: convert(source.play, 'play'),
});

const mirroredPoses = (right: PoseCells): PoseCells =>
  mapPoses(right, (frames) => frames.map(mirrorFrame));

const buildStarter = (kind: PetKind): Pack => ({
  id: kind,
  species: kind as Species,
  name: kind[0]!.toUpperCase() + kind.slice(1),
  emoji: KIND_EMOJI[kind],
  version: 1,
  poses: STARTER_POSES[kind],
  cells: { right: CELL_ART[kind], left: mirroredPoses(CELL_ART[kind]) },
  pictures: { from: 'files' },
  behavior: { walkSpeed: WALK_SPEED, play: true },
});

const STARTERS: Readonly<Record<PetKind, Pack>> = {
  cat: buildStarter('cat'),
  duck: buildStarter('duck'),
  crab: buildStarter('crab'),
  dog: buildStarter('dog'),
};

export const starterOf = (kind: PetKind): Pack => STARTERS[kind];

export const STARTER_PACKS: readonly Pack[] = PET_KINDS.map(starterOf);
