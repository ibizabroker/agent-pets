import { mirrorFrame, type Cell, type CellFrame } from './cells';
import {
  FALLBACK_EMOJI,
  FRAME,
  MAX_POSE_FRAMES,
  parseLibraryId,
  parseSpecies,
  type Pack,
  type PoseCells,
  type SheetHandle,
} from './pack';
import { mapPoses } from './starters';
import { POSES, type Pose, type PoseFrames } from './types';
import { WALK_SPEED } from './world';

export const PACK_FORMAT = 1;

export type PackProblem = {
  readonly id: string;
  readonly reason: 'too-new' | 'unusable';
  readonly detail: string;
};

const COLOR = /^#[0-9a-f]{6}$/;

export const isWidthOne = (ch: string): boolean =>
  [...ch].length === 1 &&
  (ch.codePointAt(0) as number) <= 0xffff &&
  !/\p{Emoji_Presentation}/u.test(ch);

class Problem extends Error {
  constructor(
    readonly reason: PackProblem['reason'],
    detail: string,
  ) {
    super(detail);
  }
}

const bad = (detail: string): never => {
  throw new Problem('unusable', detail);
};

type Json = Readonly<Record<string, unknown>>;

type Palette = Readonly<Record<string, string | null>>;

const objectOf = (value: unknown, field: string): Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Json)
    : bad(`${field} is not an object`);

const arrayOf = (value: unknown, field: string): readonly unknown[] =>
  Array.isArray(value) ? value : bad(`${field} is not an array`);

const textOf = (value: unknown, field: string): string =>
  typeof value === 'string' && value.trim() !== '' ? value : bad(`${field} is not a text`);

const intOf = (value: unknown, field: string): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1
    ? value
    : bad(`${field} is not a positive integer`);

const positiveOf = (value: unknown, field: string): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : bad(`${field} is not a positive number`);

const playOf = (value: unknown): boolean =>
  typeof value === 'boolean' ? value : bad('behavior.play is not true or false');

const checkFormat = (value: unknown, field: string) => {
  const format = intOf(value, field);
  if (format > PACK_FORMAT) {
    throw new Problem('too-new', `${field} ${format} is newer than ${PACK_FORMAT}`);
  }
};

const readPoses = (value: unknown): Record<Pose, PoseFrames> => {
  const raw = objectOf(value, 'poses');
  return mapPoses(
    { walk: raw.walk, sit: raw.sit, sleep: raw.sleep, play: raw.play },
    (pose, name) => {
      const frames = objectOf(pose, `poses.${name}`);
      const count = intOf(frames.count, `poses.${name}.count`);
      if (count > MAX_POSE_FRAMES) {
        bad(`poses.${name}.count is over ${MAX_POSE_FRAMES}`);
      }
      return {
        count,
        fps: positiveOf(frames.fps, `poses.${name}.fps`),
      };
    },
  );
};

const readRows = (value: unknown, field: string): readonly (readonly string[])[] => {
  const rows = arrayOf(value, field);
  if (rows.length !== 2) {
    bad(`${field} needs 2 rows`);
  }
  return rows.map((row, r) => {
    const chars = [...(typeof row === 'string' ? row : bad(`${field}[${r}] is not a text`))];
    return chars.length === 5 ? chars : bad(`${field}[${r}] needs 5 characters`);
  });
};

const readSide = (
  value: unknown,
  side: string,
  poses: Record<Pose, PoseFrames>,
  palette: Palette,
): PoseCells => {
  const raw = objectOf(value, side);
  const color = (key: string | undefined, field: string): string | null => {
    const found = key === undefined || !Object.hasOwn(palette, key) ? undefined : palette[key];
    return found === undefined
      ? bad(`${field} uses ${JSON.stringify(key)} outside the palette`)
      : found;
  };
  return mapPoses(poses, ({ count }, pose) => {
    const frames = arrayOf(raw[pose], `${side}.${pose}`);
    if (frames.length < 1 || frames.length > count) {
      bad(`${side}.${pose} needs 1 to ${count} frames`);
    }
    return frames.map((entry, i): CellFrame => {
      const field = `${side}.${pose}[${i}]`;
      const frame = objectOf(entry, field);
      const glyphs = readRows(frame.glyphs, `${field}.glyphs`);
      const fg = readRows(frame.fg, `${field}.fg`);
      const bg = readRows(frame.bg, `${field}.bg`);
      return glyphs.map((row, r) =>
        row.map((ch, c): Cell => {
          if (!isWidthOne(ch)) {
            bad(`${field}.glyphs has ${JSON.stringify(ch)}, which is not one narrow character`);
          }
          return {
            ch,
            fg: color(fg[r]?.[c], `${field}.fg`),
            bg: color(bg[r]?.[c], `${field}.bg`),
          };
        }),
      );
    });
  });
};

const readPalette = (value: unknown): Palette => {
  const palette: Record<string, string | null> = {};
  for (const [key, color] of Object.entries(objectOf(value, 'palette'))) {
    if ([...key].length !== 1) {
      bad(`palette.${key} is not a colour`);
    }
    palette[key] =
      color === null || (typeof color === 'string' && COLOR.test(color))
        ? color
        : bad(`palette.${key} is not a colour`);
  }
  return palette;
};

const keepSleepUnmirrored = (right: PoseCells): PoseCells =>
  mapPoses(right, (frames, pose) => (pose === 'sleep' ? frames : frames.map(mirrorFrame)));

const read = (petJson: unknown, blocksJson: unknown, sheet: SheetHandle): Pack => {
  const pet = objectOf(petJson, 'pet.json');
  const blocks = objectOf(blocksJson, 'blocks.json');
  checkFormat(pet.format, 'format');
  checkFormat(blocks.format, 'blocks format');
  const species = parseSpecies(textOf(pet.species, 'species'));
  const id = parseLibraryId(textOf(pet.id, 'id'));
  if (id === null) {
    return bad('id does not match the library grammar');
  }
  if (species === null || id.slice(0, id.lastIndexOf('-')) !== species) {
    return bad('id does not start with its species');
  }
  const box = objectOf(pet.box, 'box');
  if (box.columns !== 5 || box.rows !== 2) {
    bad('box is not 5 by 2');
  }
  const facing = pet.facing ?? 'right';
  if (facing !== 'right' && facing !== 'both') {
    return bad('facing is neither right nor both');
  }
  const poses = readPoses(pet.poses);
  const behavior = objectOf(pet.behavior ?? {}, 'behavior');
  const palette = readPalette(blocks.palette);
  const right = readSide(blocks.right, 'right', poses, palette);
  const emoji =
    typeof pet.emoji === 'string' && pet.emoji.trim() !== '' ? pet.emoji : FALLBACK_EMOJI;
  return {
    id,
    species,
    name: textOf(pet.name, 'name'),
    emoji,
    version: intOf(pet.version, 'version'),
    poses,
    cells: {
      right,
      left:
        facing === 'both'
          ? readSide(blocks.left, 'left', poses, palette)
          : keepSleepUnmirrored(right),
    },
    pictures: {
      from: 'sheet',
      sheet,
      facing,
      width: Math.max(...POSES.map((pose) => poses[pose].count)) * FRAME.width,
      height: POSES.length * (facing === 'both' ? 2 : 1) * FRAME.height,
    },
    behavior: {
      walkSpeed:
        behavior.walkSpeed === undefined
          ? WALK_SPEED
          : positiveOf(behavior.walkSpeed, 'behavior.walkSpeed'),
      play: behavior.play === undefined ? true : playOf(behavior.play),
    },
  };
};

export const parsePack = (
  petJson: unknown,
  blocksJson: unknown,
  sheet: SheetHandle,
): Pack | PackProblem => {
  try {
    return read(petJson, blocksJson, sheet);
  } catch (error) {
    if (!(error instanceof Problem)) {
      throw error;
    }
    const id = typeof petJson === 'object' && petJson !== null && 'id' in petJson ? petJson.id : '';
    return { id: typeof id === 'string' ? id : '', reason: error.reason, detail: error.message };
  }
};
