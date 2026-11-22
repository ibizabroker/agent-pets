import type { EngineInterface, On } from "claude-code";
import {
  applyCommand,
  BALL_PATH,
  createWorld,
  EMPTY_ROSTER,
  firstRunRoster,
  framePath,
  parsePetCommand,
  parseRoster,
  scene,
  serializeRoster,
  step,
  USAGE,
  type ArtManifest,
  type PetId,
  type Roster,
  type World,
  type WorldEvent,
} from "@agent-pets/core";

const TICK_MS = 125;
const ROSTER_POLL_TICKS = 16;
const rng = Math.random;
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` as PetId;

let world: World = createWorld(Date.now(), 80);
let rosterPath = "";
let rosterMtimeMs = 0;
let ticks = 0;
let started: Promise<void> | undefined;
let artLoad: Promise<ArtManifest | null> | undefined;
const pngs = new Map<string, string>();

const dispatch = (event: WorldEvent) => {
  world = step(world, event, rng);
};

function registerCommand($: EngineInterface) {
  return $.command.register({
    name: "pet",
    description: "Spawn, rename and play with your pets",
    argumentHint: "spawn | rename | remove | list | ball | hide | show",
  });
}

// A missing file is a first run. Anything unreadable is an empty roster, per parseRoster.
async function readRoster($: EngineInterface): Promise<{ roster: Roster; exists: boolean }> {
  if (!(await $.fs.exists(rosterPath))) return { roster: EMPTY_ROSTER, exists: false };
  try {
    return { roster: parseRoster(JSON.parse(await $.fs.read(rosterPath))), exists: true };
  } catch {
    return { roster: EMPTY_ROSTER, exists: true };
  }
}

async function writeRoster($: EngineInterface, roster: Roster) {
  await $.fs.write(rosterPath, serializeRoster(roster));
  rosterMtimeMs = (await $.fs.stat(rosterPath)).mtimeMs;
}

// Several sessions share one file. Only /pet commands write, each re-reading right before it
// writes, so the last writer wins on concurrent commands and nothing else is ever clobbered.
async function syncRoster($: EngineInterface) {
  const stat = await $.fs.stat(rosterPath).catch(() => null);
  if (!stat) {
    if (rosterMtimeMs === 0) {
      const roster = firstRunRoster(newId, rng);
      await writeRoster($, roster);
      dispatch({ type: "roster", roster, nowMs: Date.now() });
    }
    return;
  }
  if (stat.mtimeMs === rosterMtimeMs) return;
  rosterMtimeMs = stat.mtimeMs;
  dispatch({ type: "roster", roster: (await readRoster($)).roster, nowMs: Date.now() });
}

function onTick($: EngineInterface) {
  dispatch({ type: "tick", nowMs: Date.now() });
  if (++ticks % ROSTER_POLL_TICKS === 0) syncRoster($).catch(() => {});
  $.ui.invalidate("ui.render");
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
  rosterPath = `${await $.env.get("HOME")}/.agent-pets/pets.json`;
  await syncRoster($);
  $.clock.every(TICK_MS, () => onTick($));
}

function loadArt($: EngineInterface): Promise<ArtManifest | null> {
  artLoad ??= $.fs
    .read(`${$.plugin.root}/art/art.json`)
    .then((text) => JSON.parse(text) as ArtManifest)
    .catch(() => null);
  return artLoad;
}

async function png($: EngineInterface, path: string): Promise<string> {
  const cached = pngs.get(path);
  if (cached) return cached;
  const { base64 } = await $.fs.read(`${$.plugin.root}/art/${path}`, { as: "bytes" });
  pngs.set(path, base64);
  return base64;
}

function logLines($: EngineInterface, lines: readonly string[]) {
  for (const line of lines) $.ui.log(line);
}

function noteActivity() {
  dispatch({ type: "session-active", nowMs: Date.now() });
}

export function register(on: On) {
  on("session.start", async ($, e, next) => {
    await ensureStarted($).catch(() => {});
    await registerCommand($);
    return next(e);
  });
  on("prompt.submit", ($, e, next) => (noteActivity(), next(e)));
  on("tool.call", ($, e, next) => (noteActivity(), next(e)));
  on("turn.complete", ($, e, next) => (noteActivity(), next(e)));

  on("command.run", { command: "pet" }, async ($, e) => {
    await ensureStarted($);
    const cmd = parsePetCommand(e.args);
    if ("error" in cmd) {
      logLines($, [cmd.error, ...USAGE.split("\n")]);
      return {};
    }
    const current = (await readRoster($)).roster;
    const { roster, reply } = applyCommand(current, cmd, newId, rng);
    if (roster !== current) await writeRoster($, roster);
    dispatch({ type: "roster", roster, nowMs: Date.now() });
    if (cmd.type === "ball") dispatch({ type: "throw-ball", nowMs: Date.now() });
    if (reply.kind === "log") logLines($, reply.lines);
    else $.ui.toast(reply.lines.join("\n"), { timeoutMs: 4000 });
    return {};
  });

  on("ui.render", { component: "PromptHint" }, async ($, e, next) => {
    const engine = await next(e);
    if (e.surface !== "terminal") return engine;
    await ensureStarted($).catch(() => {});
    const columns = e.viewport?.columns ?? 80;
    if (columns !== world.columns) dispatch({ type: "resize", columns });
    if (e.props.isWorking !== world.working) {
      dispatch({ type: "working", working: e.props.isWorking, nowMs: Date.now() });
    }
    const art = await loadArt($);
    if (!art) return engine;
    const view = scene(world, art);
    if (view.pets.length === 0) return engine;

    const { Box, Text, Image } = $.ui.resolve(e);
    const sprites = await Promise.all(
      view.pets.map(async (p) => {
        const petArt = art.pets[p.kind];
        const source = { png: await png($, framePath(p.kind, p.pose, p.facing, p.frame)) };
        const { columns: w, rows } = petArt.box;
        const labelWidth = p.label ? p.label.length + 1 : 0;
        const labelLeft = p.column + w + labelWidth <= columns ? p.column + w + 1 : p.column - labelWidth;
        return (
          <Box key={p.id} position="absolute" left={0} top={0} width={columns} height={rows}>
            <Box position="absolute" left={p.column} top={0} width={w} height={rows}>
              <Image source={source} columns={w} rows={rows} alt={petArt.emoji} />
            </Box>
            {p.label ? (
              <Box position="absolute" left={Math.max(0, labelLeft)} top={rows - 1}>
                <Text dimColor>{p.label}</Text>
              </Box>
            ) : null}
          </Box>
        );
      }),
    );
    const ball = view.ball && (
      <Box key="ball" position="absolute" left={view.ball.column} top={view.ball.row === 1 ? 0 : 1}>
        <Image source={{ png: await png($, BALL_PATH) }} columns={1} rows={1} alt="●" />
      </Box>
    );
    return (
      <Box flexDirection="column">
        {engine}
        <Box height={2} width={columns}>
          {sprites}
          {ball}
        </Box>
      </Box>
    );
  });
}
