// packages/core/src/types.ts
var PET_KINDS = ["mochi", "squeaky", "cherry"];
var KIND_INFO = {
  mochi: { displayName: "Mochi", species: "cat", emoji: "\uD83D\uDC08" },
  squeaky: { displayName: "Squeaky", species: "duck", emoji: "\uD83E\uDD86" },
  cherry: { displayName: "Cherry", species: "crab", emoji: "\uD83E\uDD80" }
};
var framePath = (kind, pose, facing, index) => `${kind}/${pose}-${facing}-${index}.png`;
var BALL_PATH = "ball.png";
var MAX_PETS = 3;
var IDLE_MS = 3 * 60000;
// packages/core/src/commands.ts
var MAX_NAME_LENGTH = 16;
var KIND_ALIASES = {
  mochi: "mochi",
  cat: "mochi",
  squeaky: "squeaky",
  duck: "squeaky",
  cherry: "cherry",
  crab: "cherry"
};
var USAGE = [
  "/pet spawn <mochi|squeaky|cherry|cat|duck|crab> [name]",
  "/pet rename <name> <new name>",
  "/pet remove <name>",
  "/pet list",
  "/pet ball",
  "/pet hide | show"
].join(`
`);
var validName = (raw) => {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name === "")
    return { error: "Names cannot be empty." };
  if (name.length > MAX_NAME_LENGTH)
    return { error: `Names are at most ${MAX_NAME_LENGTH} characters.` };
  if (/[\u0000-\u001f\u007f]/.test(name))
    return { error: "Names cannot contain control characters." };
  return name;
};
var parsePetCommand = (args) => {
  const text = args.trim();
  if (text === "")
    return { type: "help" };
  const [verb = "", ...rest] = text.split(/\s+/);
  const tail = rest.join(" ");
  switch (verb.toLowerCase()) {
    case "help":
      return { type: "help" };
    case "list":
      return { type: "list" };
    case "ball":
      return { type: "ball" };
    case "hide":
      return { type: "hide" };
    case "show":
      return { type: "show" };
    case "spawn": {
      const kind = KIND_ALIASES[(rest[0] ?? "").toLowerCase()];
      if (!kind)
        return { error: `Pick a species: mochi (cat), squeaky (duck) or cherry (crab).` };
      const nameText = rest.slice(1).join(" ");
      if (nameText === "")
        return { type: "spawn", kind, name: null };
      const name = validName(nameText);
      return typeof name === "string" ? { type: "spawn", kind, name } : name;
    }
    case "rename": {
      const [name, ...newParts] = rest;
      if (!name || newParts.length === 0)
        return { error: "Usage: /pet rename <name> <new name>" };
      const newName = validName(newParts.join(" "));
      return typeof newName === "string" ? { type: "rename", name, newName } : newName;
    }
    case "remove":
      return tail === "" ? { error: "Usage: /pet remove <name>" } : { type: "remove", name: tail };
    default:
      return { error: `Unknown command "${verb}".` };
  }
};
// packages/core/src/roster.ts
var EMPTY_ROSTER = { version: 1, hidden: false, pets: [] };
var CUTE_NAMES = [
  "Biscuit",
  "Pudding",
  "Noodle",
  "Pickle",
  "Waffles",
  "Button",
  "Mochi Jr",
  "Peanut",
  "Dumpling",
  "Sprout",
  "Tofu",
  "Marshmallow",
  "Pebble",
  "Bean",
  "Muffin",
  "Nugget"
];
var isKind = (v) => PET_KINDS.some((k) => k === v);
var parseRoster = (json) => {
  if (typeof json !== "object" || json === null)
    return EMPTY_ROSTER;
  const raw = json;
  const pets = [];
  const seenIds = new Set;
  const seenNames = new Set;
  if (Array.isArray(raw.pets)) {
    for (const p of raw.pets) {
      if (pets.length >= MAX_PETS)
        break;
      if (typeof p !== "object" || p === null)
        continue;
      const { id, kind, name } = p;
      if (typeof id !== "string" || id === "" || !isKind(kind))
        continue;
      if (typeof name !== "string" || name.trim() === "" || name.length > MAX_NAME_LENGTH)
        continue;
      if (seenIds.has(id) || seenNames.has(name.toLowerCase()))
        continue;
      seenIds.add(id);
      seenNames.add(name.toLowerCase());
      pets.push({ id, kind, name });
    }
  }
  return { version: 1, hidden: raw.hidden === true, pets };
};
var serializeRoster = (roster) => JSON.stringify(roster, null, 2) + `
`;
var pick = (items, rng) => items[Math.floor(rng() * items.length)];
var takenNames = (roster) => new Set(roster.pets.map((p) => p.name.toLowerCase()));
var defaultName = (kind, roster, rng) => {
  const own = KIND_INFO[kind].displayName;
  return takenNames(roster).has(own.toLowerCase()) ? randomName(roster, rng) : own;
};
var randomName = (roster, rng) => {
  const taken = takenNames(roster);
  const free = CUTE_NAMES.filter((n) => !taken.has(n.toLowerCase()));
  if (free.length > 0)
    return pick(free, rng);
  for (let i = 2;; i++) {
    const candidate = `${pick(CUTE_NAMES, rng)} ${i}`;
    if (!taken.has(candidate.toLowerCase()))
      return candidate;
  }
};
var firstRunRoster = (newId, rng) => ({
  ...EMPTY_ROSTER,
  pets: [{ id: newId(), kind: pick(PET_KINDS, rng), name: randomName(EMPTY_ROSTER, rng) }]
});
var findByName = (roster, name) => roster.pets.find((p) => p.name.toLowerCase() === name.toLowerCase());
var toast = (message) => ({ kind: "toast", lines: [message] });
var log = (...lines) => ({ kind: "log", lines });
var namesOf = (roster) => roster.pets.length === 0 ? "You have no pets." : `Your pets: ${roster.pets.map((p) => p.name).join(", ")}.`;
var applyCommand = (roster, cmd, newId, rng) => {
  const fail = (message) => ({ roster, reply: log(message) });
  const noPet = (name) => ({ roster, reply: log(`No pet named ${name}.`, namesOf(roster)) });
  switch (cmd.type) {
    case "spawn": {
      if (roster.pets.length >= MAX_PETS)
        return fail(`You already have ${MAX_PETS} pets. Remove one first.`);
      const name = cmd.name ?? defaultName(cmd.kind, roster, rng);
      if (takenNames(roster).has(name.toLowerCase()))
        return fail(`You already have a pet named ${name}.`);
      const pet = { id: newId(), kind: cmd.kind, name };
      return { roster: { ...roster, pets: [...roster.pets, pet] }, reply: toast(`${name} joined the strip.`) };
    }
    case "rename": {
      const pet = findByName(roster, cmd.name);
      if (!pet)
        return noPet(cmd.name);
      const clash = findByName(roster, cmd.newName);
      if (clash && clash.id !== pet.id)
        return fail(`You already have a pet named ${cmd.newName}.`);
      const pets = roster.pets.map((p) => p.id === pet.id ? { ...p, name: cmd.newName } : p);
      return { roster: { ...roster, pets }, reply: toast(`${pet.name} is now ${cmd.newName}.`) };
    }
    case "remove": {
      const pet = findByName(roster, cmd.name);
      if (!pet)
        return noPet(cmd.name);
      return {
        roster: { ...roster, pets: roster.pets.filter((p) => p.id !== pet.id) },
        reply: toast(`${pet.name} wandered off.`)
      };
    }
    case "list": {
      if (roster.pets.length === 0)
        return { roster, reply: log("No pets yet. Try /pet spawn cat") };
      const header = `Your pets (${roster.pets.length} of ${MAX_PETS})${roster.hidden ? " [hidden]" : ""}:`;
      const rows = roster.pets.map((p) => `${KIND_INFO[p.kind].emoji} ${p.name} · ${KIND_INFO[p.kind].species}`);
      return { roster, reply: log(header, ...rows) };
    }
    case "ball":
      return { roster, reply: toast("Threw a ball.") };
    case "hide":
      return { roster: { ...roster, hidden: true }, reply: toast("Pets hidden. /pet show brings them back.") };
    case "show":
      return { roster: { ...roster, hidden: false }, reply: toast("Pets are back.") };
    case "help":
      return { roster, reply: log(...USAGE.split(`
`)) };
  }
};
// packages/core/src/world.ts
var MIN_COLUMNS = 40;
var PET_COLUMNS = 5;
var WALK_SPEED = 4;
var CHASE_SPEED = 11;
var LABEL_MS = 3000;
var MAX_STEP_MS = 500;
var CATCH_DISTANCE = 1.5;
var PLAY_MS = 800;
var BALL_LIFETIME_MS = 12000;
var BALL_MAX_KICKS = 6;
var BALL_GRAVITY = 14;
var BALL_GROUND_DRAG = 1.6;
var BALL_AIR_DRAG = 0.4;
var createWorld = (nowMs, columns) => ({
  nowMs,
  columns,
  hidden: false,
  pets: [],
  ball: null,
  lastActivityMs: nowMs,
  working: false
});
var between = (rng, minMs, maxMs) => minMs + rng() * (maxMs - minMs);
var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
var maxX = (columns) => Math.max(0, columns - PET_COLUMNS);
var isAsleep = (a) => a.kind === "sleep" || a.kind === "nap";
var start = (pet, activity, nowMs, facing = pet.facing) => ({
  ...pet,
  activity,
  activitySinceMs: nowMs,
  facing
});
var nextIdle = (pet, nowMs, rng) => {
  const roll = rng();
  if (roll < 0.5) {
    const facing = rng() < 0.5 ? "left" : "right";
    return start(pet, { kind: "walk", untilMs: nowMs + between(rng, 2000, 6000) }, nowMs, facing);
  }
  if (roll < 0.9 || pet.activity.kind === "nap") {
    return start(pet, { kind: "sit", untilMs: nowMs + between(rng, 2000, 5000) }, nowMs);
  }
  return start(pet, { kind: "nap", untilMs: nowMs + between(rng, 5000, 9000) }, nowMs);
};
var petCenter = (pet) => pet.x + PET_COLUMNS / 2;
var advanceBall = (ball, dtS, columns) => {
  let { x, height, vx, vh } = ball;
  x += vx * dtS;
  if (x < 0)
    x = 0, vx = Math.abs(vx);
  if (x > columns)
    x = columns, vx = -Math.abs(vx);
  vh -= BALL_GRAVITY * dtS;
  height += vh * dtS;
  if (height <= 0) {
    height = 0;
    vh = Math.abs(vh) > 2 ? -vh * 0.5 : 0;
    vx *= Math.exp(-BALL_GROUND_DRAG * dtS);
  } else {
    vx *= Math.exp(-BALL_AIR_DRAG * dtS);
  }
  return { ...ball, x, height, vx, vh };
};
var movePet = (pet, dtS, speed, columns) => {
  const dir = pet.facing === "right" ? 1 : -1;
  const x = pet.x + dir * speed * dtS;
  const hi = maxX(columns);
  if (x <= 0)
    return { ...pet, x: 0, facing: "right" };
  if (x >= hi)
    return { ...pet, x: hi, facing: "left" };
  return { ...pet, x };
};
var tickPet = (pet, world, nowMs, dtS, rng) => {
  const { activity } = pet;
  switch (activity.kind) {
    case "sleep":
      return pet;
    case "chase": {
      const ball = world.ball;
      if (!ball)
        return nextIdle(pet, nowMs, rng);
      const facing = ball.x >= petCenter(pet) ? "right" : "left";
      return movePet({ ...pet, facing }, dtS, CHASE_SPEED, world.columns);
    }
    case "play":
      if (nowMs < activity.untilMs)
        return pet;
      return world.ball ? start(pet, { kind: "chase" }, nowMs) : nextIdle(pet, nowMs, rng);
    case "walk":
      if (nowMs >= activity.untilMs)
        return nextIdle(pet, nowMs, rng);
      return movePet(pet, dtS, WALK_SPEED, world.columns);
    case "sit":
    case "nap":
      return nowMs >= activity.untilMs ? nextIdle(pet, nowMs, rng) : pet;
  }
};
var catcherOf = (pets, ball) => {
  if (ball.height > 1 || ball.kicks >= BALL_MAX_KICKS)
    return -1;
  let best = -1;
  let bestDist = CATCH_DISTANCE;
  pets.forEach((p, i) => {
    if (p.activity.kind !== "chase")
      return;
    const d = Math.abs(petCenter(p) - ball.x);
    if (d < bestDist)
      best = i, bestDist = d;
  });
  return best;
};
var kick = (ball, kicker, nowMs, rng) => {
  const away = ball.x >= petCenter(kicker) ? 1 : -1;
  return {
    ...ball,
    vx: away * (8 + rng() * 6),
    vh: 5 + rng() * 3,
    kicks: ball.kicks + 1,
    lastKickMs: nowMs
  };
};
var tick = (world, nowMs, rng) => {
  if (nowMs <= world.nowMs)
    return world;
  const dtS = Math.min(nowMs - world.nowMs, MAX_STEP_MS) / 1000;
  let ball = world.ball ? advanceBall(world.ball, dtS, world.columns) : null;
  if (ball && (nowMs >= ball.expiresMs || ball.kicks >= BALL_MAX_KICKS && nowMs - ball.lastKickMs > 1000)) {
    ball = null;
  }
  const shouldSleep = !world.working && nowMs - world.lastActivityMs >= IDLE_MS;
  let pets = world.pets.map((p) => {
    if (shouldSleep && p.activity.kind !== "sleep")
      return start(p, { kind: "sleep" }, nowMs);
    return tickPet(p, { ...world, ball }, nowMs, dtS, rng);
  });
  if (ball) {
    const i = catcherOf(pets, ball);
    const catcher = pets[i];
    if (catcher) {
      ball = kick(ball, catcher, nowMs, rng);
      pets = pets.map((p, j) => j === i ? start(p, { kind: "play", untilMs: nowMs + PLAY_MS }, nowMs) : p);
    }
  }
  return { ...world, nowMs, ball, pets };
};
var wake = (pet, nowMs) => isAsleep(pet.activity) ? start(pet, { kind: "sit", untilMs: nowMs + 2000 }, nowMs) : pet;
var reconcile = (world, roster, nowMs, rng) => {
  const pets = roster.pets.map((rp) => {
    const existing = world.pets.find((p) => p.id === rp.id);
    if (existing) {
      return existing.name === rp.name ? existing : { ...existing, name: rp.name, labelUntilMs: nowMs + LABEL_MS };
    }
    return {
      id: rp.id,
      kind: rp.kind,
      name: rp.name,
      x: rng() * maxX(world.columns),
      facing: rng() < 0.5 ? "left" : "right",
      activity: { kind: "sit", untilMs: nowMs + between(rng, 1000, 3000) },
      activitySinceMs: nowMs,
      labelUntilMs: nowMs + LABEL_MS
    };
  });
  return { ...world, hidden: roster.hidden, pets };
};
var step = (world, event, rng) => {
  switch (event.type) {
    case "tick":
      return tick(world, event.nowMs, rng);
    case "resize": {
      const hi = maxX(event.columns);
      return {
        ...world,
        columns: event.columns,
        pets: world.pets.map((p) => ({ ...p, x: clamp(p.x, 0, hi) })),
        ball: world.ball && { ...world.ball, x: clamp(world.ball.x, 0, event.columns) }
      };
    }
    case "roster":
      return reconcile(world, event.roster, event.nowMs, rng);
    case "session-active":
      return {
        ...world,
        lastActivityMs: event.nowMs,
        pets: world.pets.map((p) => wake(p, event.nowMs))
      };
    case "working":
      return {
        ...world,
        working: event.working,
        lastActivityMs: event.nowMs,
        pets: event.working ? world.pets.map((p) => wake(p, event.nowMs)) : world.pets
      };
    case "throw-ball": {
      const fromLeft = rng() < 0.5;
      const ball = {
        x: fromLeft ? 0 : world.columns,
        height: 0,
        vx: (fromLeft ? 1 : -1) * (18 + rng() * 6),
        vh: 0,
        kicks: 0,
        expiresMs: event.nowMs + BALL_LIFETIME_MS,
        lastKickMs: event.nowMs
      };
      const pets = world.pets.map((p) => isAsleep(p.activity) ? p : start(p, { kind: "chase" }, event.nowMs));
      return { ...world, ball, pets };
    }
  }
};
var POSE_OF = {
  walk: "walk",
  chase: "walk",
  sit: "sit",
  nap: "sleep",
  sleep: "sleep",
  play: "play"
};
var isStripVisible = (world) => !world.hidden && world.columns >= MIN_COLUMNS;
var scene = (world, art) => {
  if (!isStripVisible(world))
    return { pets: [], ball: null };
  return {
    pets: world.pets.map((p) => {
      const petArt = art.pets[p.kind];
      const pose = POSE_OF[p.activity.kind];
      const { fps, count } = petArt.poses[pose];
      const elapsedS = Math.max(0, world.nowMs - p.activitySinceMs) / 1000;
      return {
        id: p.id,
        kind: p.kind,
        column: clamp(Math.round(p.x), 0, Math.max(0, world.columns - petArt.box.columns)),
        pose,
        frame: Math.floor(elapsedS * fps) % Math.max(1, count),
        facing: p.facing,
        label: world.nowMs < p.labelUntilMs ? p.name : null
      };
    }),
    ball: world.ball ? { column: clamp(Math.round(world.ball.x), 0, world.columns - 1), row: world.ball.height >= 0.5 ? 1 : 0 } : null
  };
};
// harnesses/claude-code/src/register.tsx
var TICK_MS = 125;
var ROSTER_POLL_TICKS = 16;
var rng = Math.random;
var newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
var world2 = createWorld(Date.now(), 80);
var rosterPath = "";
var rosterMtimeMs = 0;
var ticks = 0;
var started;
var artLoad;
var pngs = new Map;
var dispatch = (event) => {
  world2 = step(world2, event, rng);
};
function registerCommand($) {
  return $.command.register({
    name: "pet",
    description: "Spawn, rename and play with your pets",
    argumentHint: "spawn | rename | remove | list | ball | hide | show"
  });
}
async function readRoster($) {
  if (!await $.fs.exists(rosterPath))
    return { roster: EMPTY_ROSTER, exists: false };
  try {
    return { roster: parseRoster(JSON.parse(await $.fs.read(rosterPath))), exists: true };
  } catch {
    return { roster: EMPTY_ROSTER, exists: true };
  }
}
async function writeRoster($, roster) {
  await $.fs.write(rosterPath, serializeRoster(roster));
  rosterMtimeMs = (await $.fs.stat(rosterPath)).mtimeMs;
}
async function syncRoster($) {
  const stat = await $.fs.stat(rosterPath).catch(() => null);
  if (!stat) {
    if (rosterMtimeMs === 0) {
      const roster = firstRunRoster(newId, rng);
      await writeRoster($, roster);
      dispatch({ type: "roster", roster, nowMs: Date.now() });
    }
    return;
  }
  if (stat.mtimeMs === rosterMtimeMs)
    return;
  rosterMtimeMs = stat.mtimeMs;
  dispatch({ type: "roster", roster: (await readRoster($)).roster, nowMs: Date.now() });
}
function onTick($) {
  dispatch({ type: "tick", nowMs: Date.now() });
  if (++ticks % ROSTER_POLL_TICKS === 0)
    syncRoster($).catch(() => {});
  $.ui.invalidate("ui.render");
}
function ensureStarted($) {
  if (!started) {
    started = start2($).catch((err) => {
      started = undefined;
      throw err;
    });
  }
  return started;
}
async function start2($) {
  await registerCommand($);
  rosterPath = `${await $.env.get("HOME")}/.agent-pets/pets.json`;
  await syncRoster($);
  $.clock.every(TICK_MS, () => onTick($));
}
function loadArt($) {
  artLoad ??= $.fs.read(`${$.plugin.root}/art/art.json`).then((text) => JSON.parse(text)).catch(() => null);
  return artLoad;
}
async function png($, path) {
  const cached = pngs.get(path);
  if (cached)
    return cached;
  const { base64 } = await $.fs.read(`${$.plugin.root}/art/${path}`, { as: "bytes" });
  pngs.set(path, base64);
  return base64;
}
function logLines($, lines) {
  for (const line of lines)
    $.ui.log(line);
}
function noteActivity() {
  dispatch({ type: "session-active", nowMs: Date.now() });
}
function register(on) {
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
      logLines($, [cmd.error, ...USAGE.split(`
`)]);
      return {};
    }
    const current = (await readRoster($)).roster;
    const { roster, reply } = applyCommand(current, cmd, newId, rng);
    if (roster !== current)
      await writeRoster($, roster);
    dispatch({ type: "roster", roster, nowMs: Date.now() });
    if (cmd.type === "ball")
      dispatch({ type: "throw-ball", nowMs: Date.now() });
    if (reply.kind === "log")
      logLines($, reply.lines);
    else
      $.ui.toast(reply.lines.join(`
`), { timeoutMs: 4000 });
    return {};
  });
  on("ui.render", { component: "PromptHint" }, async ($, e, next) => {
    const engine = await next(e);
    if (e.surface !== "terminal")
      return engine;
    await ensureStarted($).catch(() => {});
    const columns = e.viewport?.columns ?? 80;
    if (columns !== world2.columns)
      dispatch({ type: "resize", columns });
    if (e.props.isWorking !== world2.working) {
      dispatch({ type: "working", working: e.props.isWorking, nowMs: Date.now() });
    }
    const art = await loadArt($);
    if (!art)
      return engine;
    const view = scene(world2, art);
    if (view.pets.length === 0)
      return engine;
    const { Box, Text, Image } = $.ui.resolve(e);
    const sprites = await Promise.all(view.pets.map(async (p) => {
      const petArt = art.pets[p.kind];
      const source = { png: await png($, framePath(p.kind, p.pose, p.facing, p.frame)) };
      const { columns: w, rows } = petArt.box;
      const labelWidth = p.label ? p.label.length + 1 : 0;
      const labelLeft = p.column + w + labelWidth <= columns ? p.column + w + 1 : p.column - labelWidth;
      return /* @__PURE__ */ h(Box, {
        key: p.id,
        position: "absolute",
        left: 0,
        top: 0,
        width: columns,
        height: rows
      }, /* @__PURE__ */ h(Box, {
        position: "absolute",
        left: p.column,
        top: 0,
        width: w,
        height: rows
      }, /* @__PURE__ */ h(Image, {
        source,
        columns: w,
        rows,
        alt: petArt.emoji
      })), p.label ? /* @__PURE__ */ h(Box, {
        position: "absolute",
        left: Math.max(0, labelLeft),
        top: rows - 1
      }, /* @__PURE__ */ h(Text, {
        dimColor: true
      }, p.label)) : null);
    }));
    const ball = view.ball && /* @__PURE__ */ h(Box, {
      key: "ball",
      position: "absolute",
      left: view.ball.column,
      top: view.ball.row === 1 ? 0 : 1
    }, /* @__PURE__ */ h(Image, {
      source: { png: await png($, BALL_PATH) },
      columns: 1,
      rows: 1,
      alt: "●"
    }));
    return /* @__PURE__ */ h(Box, {
      flexDirection: "column"
    }, engine, /* @__PURE__ */ h(Box, {
      height: 2,
      width: columns
    }, sprites, ball));
  });
}
export {
  register
};
