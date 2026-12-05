import {
  BOX,
  POSES,
  parseFormat,
  parseSha256,
  sidesOf,
  type FORMAT,
  type PetJson,
  type Pose,
  type Sha256,
  type Side,
} from './pet';
import { at, fail, readArray, readMatch, readObject, readRecord, readText } from './read';

export type Palette = Readonly<Record<string, string | null>>;

export type BlockFrame = {
  readonly glyphs: readonly string[];
  readonly fg: readonly string[];
  readonly bg: readonly string[];
};

export type BlockPoses = Readonly<Record<Pose, readonly BlockFrame[]>>;

export type BlocksJson = {
  readonly format: typeof FORMAT;
  readonly sheetSha256: Sha256;
  readonly palette: Palette;
  readonly right: BlockPoses;
  readonly left?: BlockPoses;
};

const parsePalette = (value: unknown): Palette => {
  const raw = readRecord(value, 'palette');
  const palette: Record<string, string | null> = {};
  for (const [key, color] of Object.entries(raw)) {
    const field = at('palette', key);
    if ([...key].length !== 1) {
      fail(field, 'a palette key must be one character');
    }
    palette[key] = color === null ? null : readMatch(color, field, /^#[0-9a-f]{6}$/);
  }
  return palette;
};

const parseRows = (value: unknown, field: string, palette: Palette | null): readonly string[] => {
  const rows = readArray(value, field);
  if (rows.length !== BOX.rows) {
    fail(field, `expected ${BOX.rows} rows, got ${rows.length}`);
  }
  return rows.map((row, r) => {
    const text = readText(row, at(field, r));
    const chars = [...text];
    if (chars.length !== BOX.columns) {
      fail(at(field, r), `expected ${BOX.columns} characters, got ${chars.length}`);
    }
    const unknown = palette === null ? undefined : chars.find((ch) => !Object.hasOwn(palette, ch));
    if (unknown !== undefined) {
      fail(at(field, r), `${JSON.stringify(unknown)} is not in the palette`);
    }
    return text;
  });
};

const parseFrame = (value: unknown, field: string, palette: Palette): BlockFrame => {
  const raw = readObject(value, field, ['glyphs', 'fg', 'bg']);
  return {
    glyphs: parseRows(raw.glyphs, at(field, 'glyphs'), null),
    fg: parseRows(raw.fg, at(field, 'fg'), palette),
    bg: parseRows(raw.bg, at(field, 'bg'), palette),
  };
};

const parsePoses = (value: unknown, side: Side, pet: PetJson, palette: Palette): BlockPoses => {
  const raw = readObject(value, side, POSES);
  const pose = (name: Pose): readonly BlockFrame[] => {
    const field = at(side, name);
    const frames = readArray(raw[name], field);
    const max = pet.poses[name].count;
    if (frames.length < 1 || frames.length > max) {
      fail(field, `expected 1 to ${max} frames, got ${frames.length}`);
    }
    return frames.map((frame, i) => parseFrame(frame, at(field, i), palette));
  };
  return { walk: pose('walk'), sit: pose('sit'), sleep: pose('sleep'), play: pose('play') };
};

export const parseBlocksJson = (json: unknown, pet: PetJson): BlocksJson => {
  const sides = sidesOf(pet.facing);
  const raw = readObject(json, '', ['format', 'sheetSha256', 'palette', ...sides]);
  const format = parseFormat(raw.format, 'format');
  const sheetSha256 = parseSha256(raw.sheetSha256, 'sheetSha256');
  const palette = parsePalette(raw.palette);
  const right = parsePoses(raw.right, 'right', pet, palette);
  if (pet.facing === 'right') {
    return { format, sheetSha256, palette, right };
  }
  return { format, sheetSha256, palette, right, left: parsePoses(raw.left, 'left', pet, palette) };
};
