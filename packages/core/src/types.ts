import type { Pack, PackId } from './pack';
import type { Shelf } from './shelf';

export const PET_KINDS = ['cat', 'duck', 'crab', 'dog'] as const;
export type PetKind = (typeof PET_KINDS)[number];

export const KIND_EMOJI: Readonly<Record<PetKind, string>> = {
  cat: '🐈',
  duck: '🦆',
  crab: '🦀',
  dog: '🐕',
};

export const POSES = ['walk', 'sit', 'sleep', 'play'] as const;
export type Pose = (typeof POSES)[number];

export type Facing = 'left' | 'right';

export type PoseFrames = { readonly fps: number; readonly count: number };

export const framePath = (kind: PackId, pose: Pose, facing: Facing, index: number): string =>
  `${kind}/${pose}-${facing}-${index}.png`;

export const BALL_PATH = 'ball.png';

export type PetArt = {
  readonly kind: PetKind;
  readonly box: { readonly columns: number; readonly rows: number };
  readonly poses: Readonly<Record<Pose, PoseFrames>>;
};

export type ArtManifest = { readonly version: 1; readonly pets: Readonly<Record<PetKind, PetArt>> };

export type RosterId = string & { readonly __brand: 'RosterId' };

export type RosterPet = { readonly id: RosterId; readonly pack: PackId; readonly name: string };

export const MAX_PETS = 3;

export type Roster = {
  readonly version: 1;
  readonly hidden: boolean;
  readonly pets: readonly RosterPet[];
};

export type Activity =
  | { readonly kind: 'walk'; readonly untilMs: number }
  | { readonly kind: 'sit'; readonly untilMs: number }
  | { readonly kind: 'nap'; readonly untilMs: number }
  | { readonly kind: 'sleep' }
  | { readonly kind: 'chase' }
  | { readonly kind: 'play'; readonly untilMs: number };

export type PetState = {
  readonly id: RosterId;
  readonly pack: Pack;
  readonly name: string;
  readonly x: number;
  readonly facing: Facing;
  readonly activity: Activity;
  readonly activitySinceMs: number;
};

export type Ball = {
  readonly x: number;
  readonly height: number;
  readonly vx: number;
  readonly vh: number;
  readonly kicks: number;
  readonly expiresMs: number;
  readonly lastKickMs: number;
};

export type World = {
  readonly nowMs: number;
  readonly columns: number;
  readonly hidden: boolean;
  readonly pets: readonly PetState[];
  readonly ball: Ball | null;
  readonly lastActivityMs: number;
  readonly working: boolean;
};

export const IDLE_MS = 3 * 60_000;

export type WorldEvent =
  | { readonly type: 'tick'; readonly nowMs: number }
  | { readonly type: 'resize'; readonly columns: number }
  | {
      readonly type: 'roster';
      readonly roster: Roster;
      readonly shelf: Shelf;
      readonly nowMs: number;
    }
  | { readonly type: 'session-active'; readonly nowMs: number }
  | { readonly type: 'working'; readonly working: boolean; readonly nowMs: number }
  | { readonly type: 'throw-ball'; readonly nowMs: number };

export type Rng = () => number;

export type Placement = {
  readonly id: RosterId;
  readonly pack: Pack;
  readonly column: number;
  readonly pose: Pose;
  readonly frame: number;
  readonly facing: Facing;
};

export type Scene = {
  readonly pets: readonly Placement[];
  readonly ball: { readonly column: number; readonly row: 0 | 1 } | null;
};

export type PetCommand =
  | { readonly type: 'add'; readonly what: string | null; readonly name: string | null }
  | { readonly type: 'adopt' | 'unadopt'; readonly what: string }
  | { readonly type: 'rename'; readonly name: string; readonly newName: string }
  | { readonly type: 'remove'; readonly name: string }
  | { readonly type: 'list' }
  | { readonly type: 'ball' }
  | { readonly type: 'hide' }
  | { readonly type: 'show' }
  | { readonly type: 'force-image'; readonly enabled: boolean }
  | { readonly type: 'help' };
