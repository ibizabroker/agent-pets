import type { EngineInterface, On } from 'claude-code';
import {
  blockCells,
  BALL_PATH,
  CLAUDE_CODE_SURFACE,
  composeGroup,
  createPetRuntime,
  editForceImage,
  frameKey,
  framePath,
  groupKey,
  isSingle,
  parsePetCommand,
  pictureLoader,
  POSES,
  rosterPathFor,
  sharedLibrary,
  STARTER_PACKS,
  STRIP_ROWS,
  supportsImages,
  TICK_MS,
  usageOf,
  type Group,
  type PictureLoader,
  type RosterId,
  type PetRuntime,
  type Placed,
  type RuntimeIO,
  type SheetBytes,
} from '@agent-pets/core';
import { base64Of, bytesOf, libraryHost } from './libraryHost';

const newId = () =>
  `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` as RosterId;

const SURFACE = { ...CLAUDE_CODE_SURFACE, adopt: true };

let runtime: PetRuntime | undefined;
let started: Promise<PetRuntime> | undefined;
let settingsPath = '';
let termProgram: string | undefined;
let forceFlagAtStartup = false;
let tipShown = false;
const HINT_LINE_INDENT_COLUMNS = 2;
const COMPOSED_CACHE_MAX = 300;
const UPLOAD_DRAIN_MS = 250;

type Assets = { pngs: Map<string, string>; bitmapOf: PictureLoader };

type Mode = 'picture' | 'block';

let assetsLoad: Promise<Assets | null> | undefined;
let assets: Assets | null = null;
let sheetOf: SheetBytes = () => null;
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
let sessionStartHooksRunning = 0;

function registerCommand($: EngineInterface) {
  return $.command.register({
    name: 'pet',
    description: 'Add, adopt, rename and play with your pets',
    argumentHint:
      'add | adopt | unadopt | rename | remove | list | ball | hide | show | force-image | help',
  });
}

function onTick($: EngineInterface, runtime: PetRuntime) {
  runtime.tick().catch(() => {});
  if (sessionStartHooksRunning > 0) {
    return;
  }
  if (!assets || !renderId) {
    return $.ui.invalidate('ui.render');
  }
  const drawing = runtime.plan();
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
              cells: rasterOf(group),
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

function ensureStarted($: EngineInterface): Promise<PetRuntime> {
  if (!started) {
    started = start($).catch((err) => {
      started = undefined;
      throw err;
    });
  }
  return started;
}

function engineIO($: EngineInterface, rosterPath: string): RuntimeIO {
  return {
    readText: async (path) =>
      (await $.fs.exists(path)) ? $.fs.read(path) : null,
    writeText: (path, text) => $.fs.write(path, text),
    mtimeMs: (path) =>
      $.fs.stat(path).then(
        (stat) => stat.mtimeMs,
        () => null,
      ),
    now: Date.now,
    rng: Math.random,
    newId,
    rosterPath,
  };
}

async function start($: EngineInterface): Promise<PetRuntime> {
  await registerCommand($);
  const home = await $.env.get('HOME');
  settingsPath = `${home}/.claude/settings.json`;
  termProgram = await $.env.get('TERM_PROGRAM');
  forceFlagAtStartup =
    (await $.env.get('CLAUDE_CODE_FORCE_TERMINAL_IMAGES')) === '1';
  const library = sharedLibrary(libraryHost($), String(home));
  sheetOf = library.sheet;
  const created = createPetRuntime(
    { ...engineIO($, rosterPathFor(String(home), 'claude-code')), library },
    SURFACE,
  );
  await created.start();
  runtime = created;
  $.clock.every(TICK_MS, () => onTick($, created));
  return created;
}

function loadAssets($: EngineInterface): Promise<Assets | null> {
  assetsLoad ??= (async () => {
    const root = `${$.plugin.root}/art`;
    const files = [BALL_PATH];
    for (const pack of STARTER_PACKS) {
      for (const pose of POSES) {
        for (const facing of ['left', 'right'] as const) {
          for (let i = 0; i < pack.poses[pose].count; i++) {
            files.push(framePath(pack.id, pose, facing, i));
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
    const bitmapOf = pictureLoader({
      file: (path) => bytesOf(pngs.get(path) ?? ''),
      sheet: (handle) => sheetOf(handle),
    });
    assets = { pngs, bitmapOf };
    return assets;
  })().catch(() => null);
  return assetsLoad;
}

function sourceOf(
  a: Assets,
  group: Group,
): { png: string } | { rgba: string; width: number; height: number } {
  const first = group.items[0] as Placed;
  const single = isSingle(group);
  if (single && first.picture.from === 'file') {
    return { png: a.pngs.get(first.picture.path) ?? '' };
  }
  const key = frameKey(group);
  let source = composed.get(key);
  if (!source) {
    if (composed.size >= COMPOSED_CACHE_MAX) {
      composed.clear();
    }
    const { rgba, width, height } = single
      ? a.bitmapOf(first)
      : composeGroup(group, STRIP_ROWS, a.bitmapOf);
    source = { rgba: base64Of(rgba), width, height };
    composed.set(key, source);
  }
  return source;
}

function rasterOf(group: Group): string {
  const key = frameKey(group);
  let cells = rasters.get(key);
  if (!cells) {
    if (rasters.size >= COMPOSED_CACHE_MAX) {
      rasters.clear();
    }
    cells = base64Of(blockCells(group));
    rasters.set(key, cells);
  }
  return cells;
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
  runtime?.activity();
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
  on('classic.SessionStart', async ($, e, next) => {
    sessionStartHooksRunning++;
    try {
      await $.clock.sleep(UPLOAD_DRAIN_MS);
      return await next(e);
    } finally {
      sessionStartHooksRunning--;
    }
  });
  on('prompt.submit', ($, e, next) => (noteActivity(), next(e)));
  on('tool.call', ($, e, next) => (noteActivity(), next(e)));
  on('turn.complete', ($, e, next) => (noteActivity(), next(e)));

  on('command.run', { command: 'pet' }, async ($, e) => {
    const runtime = await ensureStarted($);
    const cmd = parsePetCommand(e.args, SURFACE);
    if ('error' in cmd) {
      return shown([cmd.error, ...usageOf(SURFACE).split('\n')]);
    }
    if (cmd.type === 'force-image') {
      await setForceImage($, cmd.enabled);
      return {};
    }
    const reply = await runtime.command(cmd);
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
    const runtime = await ensureStarted($).catch(() => null);
    if (!runtime) {
      return engine;
    }
    const columns = Math.max(
      0,
      (e.viewport?.columns ?? 80) - HINT_LINE_INDENT_COLUMNS,
    );
    runtime.resize(columns);
    runtime.working(e.props.isWorking);
    const a = await loadAssets($);
    if (!a) {
      return engine;
    }
    renderId = e.requestId;
    const { Box, Image, Raster } = $.ui.resolve(e);
    const mode: Mode = picturesExpected() ? 'picture' : 'block';
    const drawing = runtime.plan();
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
      const emoji = group.items.map((i) => i.pack?.emoji ?? '●').join('');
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
              cells={rasterOf(group)}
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
