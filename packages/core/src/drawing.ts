import {
  BALL_CELL,
  cellFrameOf,
  composeCells,
  rasterWords,
  type Cell,
  type CellLayer,
} from './cells';
import { groupOverlaps, placeScene, type Group, type Placed } from './compose';
import type { Shelf } from './shelf';
import type { ArtManifest, Placement, World } from './types';
import { scene } from './world';

export const STRIP_ROWS = 2;

export type Drawing = {
  readonly groups: readonly Group[];
  readonly placements: ReadonlyMap<string, Placement>;
  readonly layoutSig: string;
};

export const isSingle = (group: Group) => group.items.length === 1;

export const groupKey = (group: Group) =>
  isSingle(group) ? `i:${group.items[0]?.id}` : `g:${group.items.map((i) => i.id).join('+')}`;

export const frameKey = (group: Group) => group.items.map((i) => `${i.file}@${i.column}`).join('|');

export const planDrawing = (world: World, shelf: Shelf): Drawing => {
  const view = scene(world, shelf);
  const groups = groupOverlaps(placeScene(view, shelf));
  const layoutSig = JSON.stringify([
    world.columns,
    groups.map((g) => [groupKey(g), g.column, g.columns, ...g.items.map((i) => [i.top, i.rows])]),
  ]);
  return {
    groups,
    placements: new Map(view.pets.map((p) => [p.id, p])),
    layoutSig,
  };
};

const layerOf = (
  art: ArtManifest,
  item: Placed,
  top: number,
  placements: ReadonlyMap<string, Placement>,
): CellLayer => {
  const pet = placements.get(item.id);
  if (!pet) {
    return { column: item.column, top, frame: [[BALL_CELL]] };
  }
  const { count } = art.pets[pet.kind].poses[pet.pose];
  return {
    column: item.column,
    top,
    frame: cellFrameOf(pet.kind, pet.pose, pet.frame, count, pet.facing),
  };
};

export const blockCells = (
  art: ArtManifest,
  group: Group,
  placements: ReadonlyMap<string, Placement>,
): Uint8Array => {
  const layers = group.items.map((item) =>
    layerOf(art, item, isSingle(group) ? 0 : item.top, placements),
  );
  const grid = composeCells(
    group.columns,
    isSingle(group) ? (group.items[0] as Placed).rows : STRIP_ROWS,
    group.column,
    layers,
  );
  return new Uint8Array(rasterWords(grid).buffer);
};

export const stripCells = (art: ArtManifest, drawing: Drawing, columns: number): Cell[][] =>
  composeCells(
    columns,
    STRIP_ROWS,
    0,
    drawing.groups.flatMap((group) =>
      group.items.map((item) => layerOf(art, item, item.top, drawing.placements)),
    ),
  );
