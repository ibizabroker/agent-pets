import type { EngineInterface, On } from 'claude-code';
import {
  applyCommand,
  BALL_CELL,
  BALL_PATH,
  cellFrameOf,
  composeCells,
  composeGroup,
  createWorld,
  decodePng,
  editForceImage,
  EMPTY_ROSTER,
  firstRunRoster,
  KIND_EMOJI,
  FORCE_IMAGE_ENV,
  framePath,
  groupOverlaps,
  parsePetCommand,
  placeScene,
  parseRoster,
  rasterWords,
  scene,
  serializeRoster,
  step,
  supportsImages,
  USAGE,
  type ArtManifest,
  type Bitmap,
  type CellLayer,
  type Group,
  type PetId,
  type Placement,
  type Placed,
  type Roster,
  type World,
  type WorldEvent,
} from '@agent-pets/core';

const TICK_MS = 125;
const ROSTER_POLL_TICKS = 16;
const rng = Math.random;
const newId = () =>
  `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` as PetId;

let world: World = createWorld(Date.now(), 80);
let rosterPath = '';
let rosterMtimeMs = 0;
let ticks = 0;
let started: Promise<void> | undefined;
let settingsPath = '';
let termProgram: string | undefined;
let forceFlagAtStartup = false;
let tipShown = false;
const HINT_LINE_INDENT_COLUMNS = 2;
const STRIP_ROWS = 2;
const COMPOSED_CACHE_MAX = 300;

type Assets = { art: ArtManifest; pngs: Map<string, string> };
type Drawing = {
  groups: Group[];
  placements: Map<string, Placement>;
  layoutSig: string;
};

type Mode = 'picture' | 'block';

let assetsLoad: Promise<Assets | null> | undefined;
let assets: Assets | null = null;
const bitmaps = new Map<string, Bitmap>();
const composed = new Map<
  string,
  { rgba: string; width: number; height: number }
>();
const rasters = new Map<string, string>();
let renderId = '';
let drawn: {
  mode: Mode;
  layoutSig: string;
  sources: Map<string, string>;
} | null = null;
let imagesDenied = false;

const dispatch = (event: WorldEvent) => {
  world = step(world, event, rng);
};

function registerCommand($: EngineInterface) {
  return $.command.register({
    name: 'pet',
    description: 'Spawn, rename and play with your pets',
    argumentHint:
      'spawn | rename | remove | list | ball | hide | show | force-image | help',
  });
}

async function readRoster(
  $: EngineInterface,
): Promise<{ roster: Roster; exists: boolean }> {
  if (!(await $.fs.exists(rosterPath))) {
    return { roster: EMPTY_ROSTER, exists: false };
  }
  try {
    return {
      roster: parseRoster(JSON.parse(await $.fs.read(rosterPath))),
      exists: true,
    };
  } catch {
    return { roster: EMPTY_ROSTER, exists: true };
  }
}

async function writeRoster($: EngineInterface, roster: Roster) {
  await $.fs.write(rosterPath, serializeRoster(roster));
  rosterMtimeMs = (await $.fs.stat(rosterPath)).mtimeMs;
}

async function syncRoster($: EngineInterface) {
  const stat = await $.fs.stat(rosterPath).catch(() => null);
  if (!stat) {
    if (rosterMtimeMs === 0) {
      const roster = firstRunRoster(newId, rng);
      await writeRoster($, roster);
      dispatch({ type: 'roster', roster, nowMs: Date.now() });
    }
    return;
  }
  if (stat.mtimeMs === rosterMtimeMs) {
    return;
  }
  rosterMtimeMs = stat.mtimeMs;
  dispatch({
    type: 'roster',
    roster: (await readRoster($)).roster,
    nowMs: Date.now(),
  });
}

function onTick($: EngineInterface) {
  dispatch({ type: 'tick', nowMs: Date.now() });
  if (++ticks % ROSTER_POLL_TICKS === 0) {
    syncRoster($).catch(() => {});
  }
  if (!assets || !renderId) {
    return $.ui.invalidate('ui.render');
  }
  const drawing = planDrawing(assets);
  if (drawing.layoutSig !== (drawn?.layoutSig ?? '')) {
    return $.ui.invalidate('ui.render');
  }
  for (const group of drawing.groups) {
    const key = groupKey(group);
    const sourceKey = frameKey(group);
    if (drawn?.sources.get(key) === sourceKey) {
      continue;
    }
    drawn?.sources.set(key, sourceKey);
    const picture = drawn?.mode === 'picture';
    $.ui
      .blit(
        picture
          ? { requestId: renderId, key, source: sourceOf(assets, group) }
          : {
              requestId: renderId,
              key,
              cells: rasterOf(assets, group, drawing.placements),
            },
      )
      .then((result) => {
        if (!('deny' in result)) {
          return;
        }
        if (picture && result.deny?.includes(CLAUDE_CODE_ALT_DENIAL_TEXT)) {
          imagesDenied = true;
        }
        drawn = null;
        $.ui.invalidate('ui.render');
      })
      .catch(() => {});
  }
}

function ensureStarted($: EngineInterface): Promise<void> {
  if (!started) {
    started = start($).catch((err) => {
      started = undefined;
      throw err;
    });
  }
  return started;
}

async function start($: EngineInterface) {
  await registerCommand($);
  const home = await $.env.get('HOME');
  rosterPath = `${home}/.agent-pets/pets.json`;
  settingsPath = `${home}/.claude/settings.json`;
  termProgram = await $.env.get('TERM_PROGRAM');
  forceFlagAtStartup =
    (await $.env.get('CLAUDE_CODE_FORCE_TERMINAL_IMAGES')) === '1';
  await syncRoster($);
  $.clock.every(TICK_MS, () => onTick($));
}

function loadAssets($: EngineInterface): Promise<Assets | null> {
  assetsLoad ??= (async () => {
    const root = `${$.plugin.root}/art`;
    const art = JSON.parse(await $.fs.read(`${root}/art.json`)) as ArtManifest;
    const files = [BALL_PATH];
    for (const pet of Object.values(art.pets)) {
      for (const [pose, { count }] of Object.entries(pet.poses)) {
        for (const facing of ['left', 'right'] as const) {
          for (let i = 0; i < count; i++) {
            files.push(
              framePath(pet.kind, pose as keyof typeof pet.poses, facing, i),
            );
          }
        }
      }
    }
    const pngs = new Map<string, string>();
    await Promise.all(
      files.map(async (file) => {
        pngs.set(
          file,
          (await $.fs.read(`${root}/${file}`, { as: 'bytes' })).base64,
        );
      }),
    );
    assets = { art, pngs };
    return assets;
  })().catch(() => null);
  return assetsLoad;
}

const bytesOf = (base64: string): Uint8Array =>
  (Uint8Array as unknown as { fromBase64(s: string): Uint8Array }).fromBase64(
    base64,
  );
const base64Of = (bytes: Uint8Array): string =>
  (bytes as unknown as { toBase64(): string }).toBase64();

function bitmapOf(a: Assets, file: string): Bitmap {
  let bmp = bitmaps.get(file);
  if (!bmp) {
    bmp = decodePng(bytesOf(a.pngs.get(file) ?? ''));
    bitmaps.set(file, bmp);
  }
  return bmp;
}

const isSingle = (group: Group) => group.items.length === 1;
const groupKey = (group: Group) =>
  isSingle(group)
    ? `i:${group.items[0]?.id}`
    : `g:${group.items.map((i) => i.id).join('+')}`;
const frameKey = (group: Group) =>
  group.items.map((i) => `${i.file}@${i.column}`).join('|');

function sourceOf(
  a: Assets,
  group: Group,
): { png: string } | { rgba: string; width: number; height: number } {
  const first = group.items[0] as Placed;
  if (isSingle(group)) {
    return { png: a.pngs.get(first.file) ?? '' };
  }
  const key = frameKey(group);
  let source = composed.get(key);
  if (!source) {
    if (composed.size >= COMPOSED_CACHE_MAX) {
      composed.clear();
    }
    const { rgba, width, height } = composeGroup(group, STRIP_ROWS, (file) =>
      bitmapOf(a, file),
    );
    source = { rgba: base64Of(rgba), width, height };
    composed.set(key, source);
  }
  return source;
}

const cellsOf = (
  a: Assets,
  group: Group,
  placements: Map<string, Placement>,
): string => {
  const layers = group.items.map((item): CellLayer => {
    const pet = placements.get(item.id);
    const top = isSingle(group) ? 0 : item.top;
    if (!pet) {
      return { column: item.column, top, frame: [[BALL_CELL]] };
    }
    const { count } = a.art.pets[pet.kind].poses[pet.pose];
    return {
      column: item.column,
      top,
      frame: cellFrameOf(pet.kind, pet.pose, pet.frame, count, pet.facing),
    };
  });
  const grid = composeCells(
    group.columns,
    isSingle(group) ? (group.items[0] as Placed).rows : STRIP_ROWS,
    group.column,
    layers,
  );
  return base64Of(new Uint8Array(rasterWords(grid).buffer));
};

function rasterOf(
  a: Assets,
  group: Group,
  placements: Map<string, Placement>,
): string {
  const key = frameKey(group);
  let cells = rasters.get(key);
  if (!cells) {
    if (rasters.size >= COMPOSED_CACHE_MAX) {
      rasters.clear();
    }
    cells = cellsOf(a, group, placements);
    rasters.set(key, cells);
  }
  return cells;
}

function planDrawing(a: Assets): Drawing {
  const view = scene(world, a.art);
  const groups = groupOverlaps(placeScene(view, a.art));
  const layoutSig = JSON.stringify([
    world.columns,
    groups.map((g) => [
      groupKey(g),
      g.column,
      g.columns,
      ...g.items.map((i) => [i.top, i.rows]),
    ]),
  ]);
  return {
    groups,
    placements: new Map(view.pets.map((p) => [p.id, p])),
    layoutSig,
  };
}

const shown = (lines: readonly string[]) => ({
  text: lines.join('\n'),
  isTextDisplayOnly: true as const,
});

const TERMINALS_DRAWING_IMAGES_WITHOUT_FORCE_FLAG: ReadonlySet<string> =
  new Set(['ghostty', 'kitty']);

const CLAUDE_CODE_ALT_DENIAL_TEXT = 'draws its alt';

const picturesExpected = () =>
  !imagesDenied &&
  termProgram !== undefined &&
  (TERMINALS_DRAWING_IMAGES_WITHOUT_FORCE_FLAG.has(termProgram) ||
    (forceFlagAtStartup && supportsImages(termProgram)));

async function setForceImage($: EngineInterface, enabled: boolean) {
  if (enabled && !supportsImages(termProgram)) {
    return $.ui.log(
      `Not turned on. ${termProgram ?? 'This terminal'} is not known to support kitty graphics, and the flag would print garbage there.`,
    );
  }
  const source = (await $.fs.exists(settingsPath))
    ? await $.fs.read(settingsPath)
    : null;
  const edit = editForceImage(source, enabled);
  if (!edit.ok) {
    return $.ui.log(
      `${settingsPath} is not valid JSON, so it was left untouched. Fix it and try again.`,
    );
  }
  if (edit.text !== null) {
    await $.fs.write(settingsPath, edit.text);
  }
  const state = enabled ? 'on' : 'off';
  if (enabled === forceFlagAtStartup) {
    return $.ui.log(`Image mode is already ${state}.`);
  }
  $.ui.log(
    `Image mode is ${state}. Press Enter to restart Claude Code and apply it.`,
  );
  $.clock.after(100, () => prefillRestartAfterCommandReturns($));
}

async function prefillRestartAfterCommandReturns($: EngineInterface) {
  const { isFilled } = await $.prompt.fill({ text: '/restart' });
  if (!isFilled) {
    $.ui.log('Run /restart to apply image mode.');
  }
}

function noteActivity() {
  dispatch({ type: 'session-active', nowMs: Date.now() });
}

export function register(on: On) {
  on('session.start', async ($, e, next) => {
    await ensureStarted($).catch(() => {});
    await registerCommand($);
    if (termProgram === 'rex' && !forceFlagAtStartup && !tipShown) {
      tipShown = true;
      $.ui.log(
        'Pets are drawn from blocks. Run /pet force-image and restart to see them as pictures.',
      );
    }
    return next(e);
  });
  on('prompt.submit', ($, e, next) => (noteActivity(), next(e)));
  on('tool.call', ($, e, next) => (noteActivity(), next(e)));
  on('turn.complete', ($, e, next) => (noteActivity(), next(e)));

  on('command.run', { command: 'pet' }, async ($, e) => {
    await ensureStarted($);
    const cmd = parsePetCommand(e.args);
    if ('error' in cmd) {
      return shown([cmd.error, ...USAGE.split('\n')]);
    }
    if (cmd.type === 'force-image') {
      await setForceImage($, cmd.enabled);
      return {};
    }
    const current = (await readRoster($)).roster;
    const { roster, reply } = applyCommand(current, cmd, newId, rng);
    if (roster !== current) {
      await writeRoster($, roster);
    }
    dispatch({ type: 'roster', roster, nowMs: Date.now() });
    if (cmd.type === 'ball') {
      dispatch({ type: 'throw-ball', nowMs: Date.now() });
    }
    if (reply.kind === 'log') {
      return shown(reply.lines);
    }
    $.ui.toast(reply.lines.join('\n'), { timeoutMs: 4000 });
    return {};
  });

  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const engine = await next(e);
    if (e.surface !== 'terminal') {
      return engine;
    }
    await ensureStarted($).catch(() => {});
    const columns = Math.max(
      0,
      (e.viewport?.columns ?? 80) - HINT_LINE_INDENT_COLUMNS,
    );
    if (columns !== world.columns) {
      dispatch({ type: 'resize', columns });
    }
    if (e.props.isWorking !== world.working) {
      dispatch({
        type: 'working',
        working: e.props.isWorking,
        nowMs: Date.now(),
      });
    }
    const a = await loadAssets($);
    if (!a) {
      return engine;
    }
    renderId = e.requestId;
    const { Box, Text, Image, Raster } = $.ui.resolve(e);
    const mode: Mode = picturesExpected() ? 'picture' : 'block';
    const drawing = planDrawing(a);
    drawn = {
      mode,
      layoutSig: drawing.layoutSig,
      sources: new Map(drawing.groups.map((g) => [groupKey(g), frameKey(g)])),
    };
    if (drawing.groups.length === 0) {
      return engine;
    }

    const sprites = drawing.groups.map((group) => {
      const first = group.items[0] as Placed;
      const single = isSingle(group);
      const rows = single ? first.rows : STRIP_ROWS;
      const emoji = group.items
        .map((i) => (i.id === 'ball' ? '●' : KIND_EMOJI[petKindOf(i.file)]))
        .join('');
      return (
        <Box
          key={groupKey(group)}
          position="absolute"
          left={group.column}
          top={single ? first.top : 0}
          width={group.columns}
          height={rows}
        >
          {mode === 'picture' ? (
            <Image
              key={groupKey(group)}
              source={sourceOf(a, group)}
              columns={group.columns}
              rows={rows}
              alt={emoji}
            />
          ) : (
            <Raster
              key={groupKey(group)}
              columns={group.columns}
              rows={rows}
              cells={rasterOf(a, group, drawing.placements)}
            />
          )}
        </Box>
      );
    });
    return (
      <Box flexDirection="column">
        {engine}
        <Box height={STRIP_ROWS} width={columns}>
          {sprites}
        </Box>
      </Box>
    );
  });
}

const petKindOf = (file: string) =>
  file.split('/')[0] as keyof ArtManifest['pets'];
