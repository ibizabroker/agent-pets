import { CELL_ART, mirrorFrame } from './cells';
import type { FrameKeys, Pack, PoseCells, Species } from './pack';
import {
  KIND_EMOJI,
  PET_KINDS,
  POSES,
  framePath,
  type Facing,
  type PetKind,
  type Pose,
  type PoseFrames,
} from './types';
import { WALK_SPEED } from './world';

const SIT = { count: 12, fps: 4 };
const SLEEP = { count: 6, fps: 1.9 };

export const STARTER_POSES: Readonly<Record<PetKind, Readonly<Record<Pose, PoseFrames>>>> = {
  cat: { walk: { count: 6, fps: 10.2 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  duck: { walk: { count: 6, fps: 8.4 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  crab: { walk: { count: 4, fps: 8.8 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  dog: { walk: { count: 6, fps: 12 }, sit: SIT, sleep: SLEEP, play: { count: 16, fps: 20 } },
};

const mirroredPoses = (right: PoseCells): PoseCells =>
  Object.fromEntries(
    POSES.map((pose) => [pose, right[pose].map(mirrorFrame)]),
  ) as unknown as PoseCells;

const keysOf = (kind: PetKind): FrameKeys => {
  const side = (facing: Facing) =>
    Object.fromEntries(
      POSES.map((pose) => [
        pose,
        Array.from({ length: STARTER_POSES[kind][pose].count }, (_, i) =>
          framePath(kind, pose, facing, i),
        ),
      ]),
    ) as Record<Pose, string[]>;
  return { left: side('left'), right: side('right') };
};

const starterPack = (kind: PetKind): Pack => ({
  id: kind,
  species: kind as Species,
  name: kind[0]!.toUpperCase() + kind.slice(1),
  emoji: KIND_EMOJI[kind],
  version: 1,
  poses: STARTER_POSES[kind],
  cells: { right: CELL_ART[kind], left: mirroredPoses(CELL_ART[kind]) },
  pictures: { from: 'files', keys: keysOf(kind) },
  behavior: { walkSpeed: WALK_SPEED, play: true },
});

export const STARTER_PACKS: readonly Pack[] = PET_KINDS.map(starterPack);
