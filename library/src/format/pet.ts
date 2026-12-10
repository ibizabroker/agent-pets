import { MAX_POSE_FRAMES } from '@agent-pets/core';
import {
  at,
  fail,
  readInt,
  readMatch,
  readObject,
  readOneOf,
  readPositive,
  readString,
} from './read';

export const FORMAT = 1;
export const POSES = ['walk', 'sit', 'sleep', 'play'] as const;
export type Pose = (typeof POSES)[number];
export const FRAME_W = 100;
export const FRAME_H = 84;
export const BOX = { columns: 5, rows: 2 } as const;
export type Box = typeof BOX;
export const MAX_PET_BYTES = 2 * 1024 * 1024;

export type Species = string & { readonly __brand: 'Species' };
export type PetId = string & { readonly __brand: 'PetId' };
export type IsoDate = string & { readonly __brand: 'IsoDate' };
export type Sha256 = string & { readonly __brand: 'Sha256' };

export const parseSha256 = (value: unknown, field: string): Sha256 =>
  readMatch(value, field, /^[0-9a-f]{64}$/) as Sha256;

const SPECIES = /^[a-z]+(-[a-z]+)*$/;
const PET_ID = /^[a-z]+(-[a-z]+)*-[1-9][0-9]*$/;

export const parseSpecies = (value: unknown, field = 'species'): Species =>
  readMatch(value, field, SPECIES) as Species;

export const parsePetId = (value: unknown, field = 'id'): PetId =>
  readMatch(value, field, PET_ID) as PetId;

export const splitPetId = (id: PetId): { species: Species; number: number } => {
  const dash = id.lastIndexOf('-');
  return { species: id.slice(0, dash) as Species, number: Number(id.slice(dash + 1)) };
};

export const parseIsoDate = (value: unknown, field: string): IsoDate => {
  const text = readMatch(value, field, /^\d{4}-\d{2}-\d{2}$/);
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text)
    ? (text as IsoDate)
    : fail(field, `${text} is not a calendar date`);
};

export type Facing = 'right' | 'both';
export type PoseFrames = { readonly count: number; readonly fps: number };
export type Behavior = { readonly walkSpeed: number; readonly play: boolean };

export type PetJson = {
  readonly format: typeof FORMAT;
  readonly id: PetId;
  readonly species: Species;
  readonly name: string;
  readonly emoji: string;
  readonly version: number;
  readonly added: IsoDate;
  readonly facing: Facing;
  readonly box: Box;
  readonly poses: Readonly<Record<Pose, PoseFrames>>;
  readonly behavior: Behavior;
};

export const parseFormat = (value: unknown, field: string): typeof FORMAT =>
  readOneOf(value, field, [FORMAT]);

export const parseBox = (value: unknown, field: string): Box => {
  const raw = readObject(value, field, ['columns', 'rows']);
  readOneOf(raw.columns, at(field, 'columns'), [BOX.columns]);
  readOneOf(raw.rows, at(field, 'rows'), [BOX.rows]);
  return BOX;
};

export const parsePoses = (value: unknown, base = 'poses'): Readonly<Record<Pose, PoseFrames>> => {
  const raw = readObject(value, base, POSES);
  const pose = (name: Pose): PoseFrames => {
    const field = at(base, name);
    const frames = readObject(raw[name], field, ['count', 'fps']);
    const count = readInt(frames.count, at(field, 'count'), 1);
    return {
      count:
        count > MAX_POSE_FRAMES
          ? fail(at(field, 'count'), `expected at most ${MAX_POSE_FRAMES} frames, got ${count}`)
          : count,
      fps: readPositive(frames.fps, at(field, 'fps')),
    };
  };
  return { walk: pose('walk'), sit: pose('sit'), sleep: pose('sleep'), play: pose('play') };
};

const parseBehavior = (value: unknown): Behavior => {
  const raw = readObject(value, 'behavior', ['walkSpeed', 'play']);
  return {
    walkSpeed: readPositive(raw.walkSpeed, 'behavior.walkSpeed'),
    play: readOneOf(raw.play, 'behavior.play', [true, false]),
  };
};

export const parsePetJson = (json: unknown): PetJson => {
  const raw = readObject(json, '', [
    'format',
    'id',
    'species',
    'name',
    'emoji',
    'version',
    'added',
    'facing',
    'box',
    'poses',
    'behavior',
  ]);
  const format = parseFormat(raw.format, 'format');
  const id = parsePetId(raw.id);
  const species = parseSpecies(raw.species);
  if (splitPetId(id).species !== species) {
    fail('id', `${id} does not start with its species, ${species}`);
  }
  return {
    format,
    id,
    species,
    name: readString(raw.name, 'name'),
    emoji: readString(raw.emoji, 'emoji'),
    version: readInt(raw.version, 'version', 1),
    added: parseIsoDate(raw.added, 'added'),
    facing: raw.facing === undefined ? 'right' : readOneOf(raw.facing, 'facing', ['right', 'both']),
    box: parseBox(raw.box, 'box'),
    poses: parsePoses(raw.poses),
    behavior: parseBehavior(raw.behavior),
  };
};

export type Side = 'right' | 'left';

export const sidesOf = (facing: Facing): readonly Side[] =>
  facing === 'both' ? ['right', 'left'] : ['right'];

export const sheetRow = (pose: Pose, side: Side): number =>
  (side === 'left' ? POSES.length : 0) + POSES.indexOf(pose);

export const sheetSize = (
  pet: Pick<PetJson, 'facing' | 'poses'>,
): { width: number; height: number } => ({
  width: Math.max(...POSES.map((pose) => pet.poses[pose].count)) * FRAME_W,
  height: POSES.length * sidesOf(pet.facing).length * FRAME_H,
});
