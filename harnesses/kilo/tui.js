// @bun
// src/tui.tsx
import { setProp as _$setProp3 } from "@opentui/solid";
import { effect as _$effect3 } from "@opentui/solid";
import { insert as _$insert3 } from "@opentui/solid";
import { createElement as _$createElement3 } from "@opentui/solid";
import { createComponent as _$createComponent4 } from "@opentui/solid";

// ../../packages/core/src/types.ts
var PET_KINDS = ["cat", "duck", "crab", "dog"];
var KIND_EMOJI = {
  cat: "\uD83D\uDC08",
  duck: "\uD83E\uDD86",
  crab: "\uD83E\uDD80",
  dog: "\uD83D\uDC15"
};
var POSES = ["walk", "sit", "sleep", "play"];
var framePath = (kind, pose, facing, index) => `${kind}/${pose}-${facing}-${index}.png`;
var BALL_PATH = "ball.png";
var MAX_PETS = 3;
var IDLE_MS = 3 * 60000;
// ../../packages/core/src/commands.ts
var MAX_NAME_LENGTH = 16;
var KINDS_WIDTH = 76;
var addUsageOf = (kinds) => `/pet add [${kinds.join("|")}] [name]`;
var MAX_ADD_USAGE = addUsageOf(PET_KINDS).length;
var addInfo = (kinds) => {
  const about = "Add a pet. Kind and name are random if left out.";
  const usage = addUsageOf(kinds);
  return usage.length <= MAX_ADD_USAGE ? { usage, about } : { usage: "/pet add [kind] [name]", about, kinds };
};
var kindLines = (kinds) => {
  const lines = [];
  let line = "  Kinds:";
  kinds.forEach((kind, i) => {
    const word = i === kinds.length - 1 ? kind : `${kind},`;
    if (line.length + word.length + 1 > KINDS_WIDTH) {
      lines.push(line);
      line = `  ${word}`;
    } else {
      line += ` ${word}`;
    }
  });
  return [...lines, line];
};
var commandsFor = (kinds) => [
  addInfo(kinds),
  { usage: "/pet adopt <id>", about: "Adopt a pet from the library.", needs: "adopt" },
  {
    usage: "/pet unadopt <id>",
    about: "Send an adopted pet back to the library.",
    needs: "adopt"
  },
  { usage: "/pet rename <name> <new name>", about: "Give a pet a new name." },
  { usage: "/pet remove <name>", about: "Send a pet home." },
  { usage: "/pet list", about: "Show your pets." },
  { usage: "/pet ball", about: "Throw a ball for your pets to chase." },
  { usage: "/pet hide | show", about: "Hide the pets, or bring them back." },
  {
    usage: "/pet force-image [on|off]",
    about: "Show pets as pictures in terminals like Rex.",
    needs: "forceImage"
  }
];
var SURFACE = { forceImage: false, adopt: false };
var CLAUDE_CODE_SURFACE = { forceImage: true, adopt: false };
var offered = (surface, kinds = PET_KINDS) => commandsFor(kinds).filter((c) => c.needs === undefined || surface[c.needs]);
var usageOf = (surface, kinds = PET_KINDS) => offered(surface, kinds).flatMap((c) => [c.usage, ...c.kinds ? kindLines(c.kinds) : []]).join(`
`);
var subcommandsOf = (surface) => [
  ...offered(surface).flatMap((c) => c.usage.replace(/^\/pet /, "").split(" | ").map((part) => {
    const [name = "", ...args] = part.split(" ");
    return { name, args: args.join(" "), about: c.about };
  })),
  { name: "help", args: "", about: "Show the pet commands." }
];
var helpOf = (surface, kinds = PET_KINDS) => {
  const commands = offered(surface, kinds);
  const width = Math.max(...commands.map((c) => c.usage.length));
  return [
    "Pet commands:",
    ...commands.flatMap((c) => [
      `${c.usage.padEnd(width)}   ${c.about}`,
      ...c.kinds ? kindLines(c.kinds) : []
    ])
  ];
};
var isControlCharacter = (ch) => {
  const code = ch.codePointAt(0);
  return code <= 31 || code === 127;
};
var validName = (raw) => {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name === "") {
    return { error: "Names cannot be empty." };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Names are at most ${MAX_NAME_LENGTH} characters.` };
  }
  if ([...name].some(isControlCharacter)) {
    return { error: "Names cannot contain control characters." };
  }
  return name;
};
var parsePetCommand = (args, surface = CLAUDE_CODE_SURFACE) => {
  const text = args.trim();
  if (text === "") {
    return { type: "help" };
  }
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
    case "force-image": {
      if (!surface.forceImage) {
        return { error: `Unknown command "${verb}".` };
      }
      const arg = tail.toLowerCase();
      if (arg === "" || arg === "on") {
        return { type: "force-image", enabled: true };
      }
      if (arg === "off") {
        return { type: "force-image", enabled: false };
      }
      return { error: "Usage: /pet force-image [on|off]" };
    }
    case "add": {
      if (rest.length === 0) {
        return { type: "add", what: null, name: null };
      }
      const what = (rest[0] ?? "").toLowerCase();
      const nameText = rest.slice(1).join(" ");
      if (nameText === "") {
        return { type: "add", what, name: null };
      }
      const name = validName(nameText);
      return typeof name === "string" ? { type: "add", what, name } : name;
    }
    case "adopt":
    case "unadopt": {
      if (!surface.adopt) {
        return { error: `Unknown command "${verb}".` };
      }
      const type = verb.toLowerCase() === "adopt" ? "adopt" : "unadopt";
      const [what, ...more] = rest;
      return what && more.length === 0 ? { type, what: what.toLowerCase() } : { error: `Usage: /pet ${type} <id>` };
    }
    case "rename": {
      const [name, ...newParts] = rest;
      if (!name || newParts.length === 0) {
        return { error: "Usage: /pet rename <name> <new name>" };
      }
      const newName = validName(newParts.join(" "));
      return typeof newName === "string" ? { type: "rename", name, newName } : newName;
    }
    case "remove":
      return tail === "" ? { error: "Usage: /pet remove <name>" } : { type: "remove", name: tail };
    default:
      return { error: `Unknown command "${verb}".` };
  }
};
// ../../packages/core/src/pack.ts
var LIBRARY_ID = /^[a-z]+(-[a-z]+)*-[1-9][0-9]*$/;
var parseLibraryId = (word) => LIBRARY_ID.test(word) ? word : null;
var SPECIES = /^[a-z]+(-[a-z]+)*$/;
var parseSpecies = (word) => SPECIES.test(word) ? word : null;
var FALLBACK_EMOJI = "\uD83D\uDC3E";
var FRAME = { width: 100, height: 84 };
var MAX_POSE_FRAMES = 24;
var pictureOf = (pack, pose, facing, index) => {
  const { pictures } = pack;
  if (pictures.from === "files") {
    return { from: "file", path: framePath(pack.id, pose, facing, index) };
  }
  const both = pictures.facing === "both";
  const row = POSES.indexOf(pose) + (both && facing === "left" ? POSES.length : 0);
  return {
    from: "sheet",
    sheet: pictures.sheet,
    x: index * FRAME.width,
    y: row * FRAME.height,
    width: FRAME.width,
    height: FRAME.height,
    mirror: !both && facing === "left" && pose !== "sleep"
  };
};
var pictureKey = (pack, pose, facing, index) => {
  const path = framePath(pack.id, pose, facing, index);
  return pack.pictures.from === "files" ? path : `${path}@${pack.pictures.sheet}`;
};
var cellsOf = (pack, pose, facing, index) => {
  const frames = pack.cells[facing][pose];
  const slot = Math.floor(index * frames.length / Math.max(1, pack.poses[pose].count));
  return frames[Math.min(frames.length - 1, slot)];
};
var cropPicture = (rgba, width, height, picture) => {
  const out = new Uint8Array(picture.width * picture.height * 4);
  for (let y = 0;y < picture.height; y++) {
    for (let x = 0;x < picture.width; x++) {
      const sx = picture.x + (picture.mirror ? picture.width - 1 - x : x);
      const sy = picture.y + y;
      if (sx < 0 || sx >= width || sy < 0 || sy >= height) {
        continue;
      }
      const from = (sy * width + sx) * 4;
      out.set(rgba.subarray(from, from + 4), (y * picture.width + x) * 4);
    }
  }
  return { width: picture.width, height: picture.height, rgba: out };
};

// ../../packages/core/src/roster.ts
var EMPTY_ROSTER = { version: 1, hidden: false, pets: [] };
var PET_NAMES = [
  "Biscuit",
  "Pudding",
  "Noodle",
  "Pickle",
  "Waffles",
  "Button",
  "Peanut",
  "Dumpling",
  "Sprout",
  "Tofu",
  "Marshmallow",
  "Pebble",
  "Bean",
  "Muffin",
  "Nugget",
  "Cupcake",
  "Pumpkin",
  "Sesame",
  "Truffle",
  "Clover",
  "Maple",
  "Honey",
  "Cookie",
  "Bubbles",
  "Sprinkles",
  "Jellybean",
  "Cinnamon",
  "Pancake",
  "Gizmo",
  "Pixel",
  "Poppy",
  "Olive",
  "Ziggy",
  "Fudge",
  "Butterscotch",
  "Biscotti",
  "Meringue",
  "Pretzel",
  "Taco",
  "Churro",
  "Mango",
  "Kiwi",
  "Peaches",
  "Ginger",
  "Toffee",
  "Brownie",
  "Cashew",
  "Zephyr",
  "Pippin",
  "Wobble"
];
var LEGACY_KINDS = new Map([
  ["mochi", "cat"],
  ["squeaky", "duck"],
  ["cherry", "crab"]
]);
var parsePackId = (v) => {
  if (typeof v !== "string") {
    return;
  }
  return PET_KINDS.find((k) => k === v) ?? LEGACY_KINDS.get(v) ?? parseLibraryId(v) ?? undefined;
};
var parseRoster = (json) => {
  if (typeof json !== "object" || json === null) {
    return EMPTY_ROSTER;
  }
  const raw = json;
  const pets = [];
  const seenIds = new Set;
  const seenNames = new Set;
  if (Array.isArray(raw.pets)) {
    for (const p of raw.pets) {
      if (pets.length >= MAX_PETS) {
        break;
      }
      if (typeof p !== "object" || p === null) {
        continue;
      }
      const { id, kind: rawKind, name } = p;
      const pack = parsePackId(rawKind);
      if (typeof id !== "string" || id === "" || !pack) {
        continue;
      }
      if (typeof name !== "string" || name.trim() === "" || name.length > MAX_NAME_LENGTH) {
        continue;
      }
      if (seenIds.has(id) || seenNames.has(name.toLowerCase())) {
        continue;
      }
      seenIds.add(id);
      seenNames.add(name.toLowerCase());
      pets.push({ id, pack, name });
    }
  }
  return { version: 1, hidden: raw.hidden === true, pets };
};
var serializeRoster = (roster) => {
  const file = {
    version: roster.version,
    hidden: roster.hidden,
    pets: roster.pets.map((p) => ({ id: p.id, kind: p.pack, name: p.name }))
  };
  return JSON.stringify(file, null, 2) + `
`;
};
var pick = (items, rng) => items[Math.floor(rng() * items.length)];
var takenNames = (roster) => new Set(roster.pets.map((p) => p.name.toLowerCase()));
var randomName = (roster, rng) => {
  const taken = takenNames(roster);
  const free = PET_NAMES.filter((n) => !taken.has(n.toLowerCase()));
  if (free.length > 0) {
    return pick(free, rng);
  }
  for (let i = 2;; i++) {
    const candidate = `${pick(PET_NAMES, rng)} ${i}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
};
var firstRunRoster = (newId, rng) => ({
  ...EMPTY_ROSTER,
  pets: [{ id: newId(), pack: pick(PET_KINDS, rng), name: randomName(EMPTY_ROSTER, rng) }]
});
var findByName = (roster, name) => roster.pets.find((p) => p.name.toLowerCase() === name.toLowerCase());
var MAX_ECHO = 40;
var echoed = (typed) => typed.length > MAX_ECHO ? `${typed.slice(0, MAX_ECHO)}...` : typed;
var toast = (message) => ({ kind: "toast", lines: [message] });
var log = (...lines) => ({ kind: "log", lines });
var namesOf = (roster) => roster.pets.length === 0 ? "You have no pets." : `Your pets: ${roster.pets.map((p) => p.name).join(", ")}.`;
var problemLine = (problem) => problem.reason === "too-new" ? `${problem.id} needs a newer agent-pets.` : `${problem.id} is damaged: ${problem.detail}.`;
var skippedLine = (problem) => problem.reason === "unusable" && problem.id !== "" ? `${problemLine(problem)} /pet adopt ${problem.id} reinstalls it.` : problemLine(problem);
var applyCommand = (roster, cmd, shelf, newId, rng, surface) => {
  const fail = (message) => ({ roster, reply: log(message) });
  const noPet = (name) => ({
    roster,
    reply: log(`No pet named ${name}.`, namesOf(roster))
  });
  switch (cmd.type) {
    case "add": {
      if (roster.pets.length >= MAX_PETS) {
        const away = roster.pets.filter((p) => !shelf.packs.has(p.pack)).map((p) => p.name);
        return fail(away.length === 0 ? `You already have ${MAX_PETS} pets. Remove one first.` : `You already have ${MAX_PETS} pets. ${listOf(away)} ${away.length === 1 ? "is" : "are"} not installed, so /pet remove ${away[0]} makes room.`);
      }
      const name = cmd.name ?? randomName(roster, rng);
      if (takenNames(roster).has(name.toLowerCase())) {
        return fail(`You already have a pet named ${name}.`);
      }
      const pet = {
        id: newId(),
        pack: cmd.from.length > 1 ? pick(cmd.from, rng) : cmd.from[0],
        name
      };
      return {
        roster: { ...roster, pets: [...roster.pets, pet] },
        reply: toast(`${name} joined the strip.`)
      };
    }
    case "rename": {
      const pet = findByName(roster, cmd.name);
      if (!pet) {
        return noPet(cmd.name);
      }
      const clash = findByName(roster, cmd.newName);
      if (clash && clash.id !== pet.id) {
        return fail(`You already have a pet named ${cmd.newName}.`);
      }
      const pets = roster.pets.map((p) => p.id === pet.id ? { ...p, name: cmd.newName } : p);
      return { roster: { ...roster, pets }, reply: toast(`${pet.name} is now ${cmd.newName}.`) };
    }
    case "remove": {
      const pet = findByName(roster, cmd.name);
      if (!pet) {
        return noPet(cmd.name);
      }
      return {
        roster: { ...roster, pets: roster.pets.filter((p) => p.id !== pet.id) },
        reply: toast(`${pet.name} wandered off.`)
      };
    }
    case "list": {
      const skipped = shelf.skipped.map(skippedLine);
      if (roster.pets.length === 0) {
        return { roster, reply: log("No pets yet. Try /pet add cat", ...skipped) };
      }
      const header = `Your pets (${roster.pets.length} of ${MAX_PETS})${roster.hidden ? " [hidden]" : ""}:`;
      const rows = roster.pets.map((p) => {
        const pack = shelf.packs.get(p.pack);
        if (pack) {
          return `${pack.emoji} ${p.name} \xB7 ${p.pack}`;
        }
        const hint = surface.adopt ? `: /pet adopt ${p.pack}` : "";
        return `${FALLBACK_EMOJI} ${p.name} \xB7 ${p.pack} (not installed${hint})`;
      });
      return { roster, reply: log(header, ...rows, ...skipped) };
    }
    case "ball":
      return { roster, reply: toast("Threw a ball.") };
    case "hide":
      return {
        roster: { ...roster, hidden: true },
        reply: toast("Pets hidden. /pet show brings them back.")
      };
    case "show":
      return { roster: { ...roster, hidden: false }, reply: toast("Pets are back.") };
    case "force-image":
      return {
        roster,
        reply: log("force-image edits Claude Code settings, so only the harness handles it.")
      };
  }
};
var listOf = (names) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
var namesFrom = (roster, pack) => roster.pets.filter((p) => p.pack === pack).map((p) => p.name);
var applyAdoption = (roster, adoption, newId, rng) => {
  const say = (reply) => ({ roster, reply });
  switch (adoption.outcome) {
    case "starter":
      return say(log(`${adoption.what} is already yours.`));
    case "missing":
      return say(log(`No pet ${echoed(adoption.what)} in the library.`));
    case "unreachable":
      return say(log("Couldn't reach the library. Try again in a moment."));
    case "unreadable":
      return say(log("Couldn't read the library's list. It may need a newer agent-pets."));
    case "problem":
      return say(log(problemLine(adoption.problem)));
    case "unwritable":
      return say(log(`Couldn't save ${adoption.id} in the library folder. Check that it can be written.`));
    case "unshelved":
      return say(log(`Saved ${adoption.id}, but couldn't read the library folder back. Run /pet adopt ${adoption.id} again in a moment.`));
    case "installed": {
      const { id, was, now } = adoption;
      const here = namesFrom(roster, id);
      if (here.length > 0 && was === null) {
        return say(toast(`${id} is installed. ${listOf(here)} came back to the strip.`));
      }
      if (here.length > 0) {
        return say(toast(was === now ? `${id} is up to date.` : `${id} updated to version ${now}.`));
      }
      if (roster.pets.length >= MAX_PETS) {
        return say(log(`${id} is installed. Your roster is full: /pet remove <name> to make room, then /pet add ${id}.`));
      }
      const name = randomName(roster, rng);
      return {
        roster: { ...roster, pets: [...roster.pets, { id: newId(), pack: id, name }] },
        reply: toast(`${id} is installed. ${name} joined the strip.`)
      };
    }
  }
};
var applyUnadoption = (roster, unadoption) => {
  if (unadoption.outcome === "starter") {
    return { roster, reply: log(`${unadoption.what} is a starter, not a library pet.`) };
  }
  if (unadoption.outcome === "unknown") {
    return { roster, reply: log(`${echoed(unadoption.what)} is not installed.`) };
  }
  if (unadoption.outcome === "stuck") {
    return { roster, reply: log(`Couldn't remove ${unadoption.id}. Try again in a moment.`) };
  }
  const { id, installed } = unadoption;
  const left = namesFrom(roster, id);
  if (left.length === 0) {
    const reply = installed ? toast(`${id} went back to the library.`) : log(`${id} is not installed.`);
    return { roster, reply };
  }
  return {
    roster: { ...roster, pets: roster.pets.filter((p) => p.pack !== id) },
    reply: toast(`${id} went back to the library. ${listOf(left)} left the strip.`)
  };
};
// ../../packages/core/src/world.ts
var MIN_COLUMNS_FOR_STRIP = 40;
var PET_COLUMNS = 5;
var ROOMIER_SIDE_ODDS = 0.65;
var WALK_SPEED = 4;
var CHASE_SPEED = 11;
var MAX_STEP_MS = 500;
var BALL_COLUMNS = 1;
var CATCH_DISTANCE = PET_COLUMNS / 2;
var PLAY_MS = 800;
var BALL_LIFETIME_MS = 15000;
var BALL_MAX_KICKS = 8;
var BALL_KICK_COOLDOWN_MS = 700;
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
var nextIdle = (pet, nowMs, columns, rng) => {
  const roll = rng();
  if (roll < 0.5) {
    const moreRoomRight = pet.x < maxX(columns) / 2;
    const towardRoom = rng() < ROOMIER_SIDE_ODDS;
    const facing = moreRoomRight === towardRoom ? "right" : "left";
    return start(pet, { kind: "walk", untilMs: nowMs + between(rng, 2000, 6000) }, nowMs, facing);
  }
  if (roll < 0.9 || pet.activity.kind === "nap") {
    return start(pet, { kind: "sit", untilMs: nowMs + between(rng, 2000, 5000) }, nowMs);
  }
  return start(pet, { kind: "nap", untilMs: nowMs + between(rng, 5000, 9000) }, nowMs);
};
var petCenter = (pet) => pet.x + PET_COLUMNS / 2;
var ballCenter = (ball) => ball.x + BALL_COLUMNS / 2;
var ballMaxX = (columns) => Math.max(0, columns - BALL_COLUMNS);
var advanceBall = (ball, dtS, columns) => {
  let { x, height, vx, vh } = ball;
  x += vx * dtS;
  if (x < 0) {
    x = 0;
    vx = Math.abs(vx);
  }
  if (x > ballMaxX(columns)) {
    x = ballMaxX(columns);
    vx = -Math.abs(vx);
  }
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
  if (x <= 0) {
    return { ...pet, x: 0, facing: "right" };
  }
  if (x >= hi) {
    return { ...pet, x: hi, facing: "left" };
  }
  return { ...pet, x };
};
var tickPet = (pet, world, nowMs, dtS, rng) => {
  const { activity } = pet;
  switch (activity.kind) {
    case "sleep":
      return pet;
    case "chase": {
      const ball = world.ball;
      if (!ball) {
        return nextIdle(pet, nowMs, world.columns, rng);
      }
      const facing = ballCenter(ball) >= petCenter(pet) ? "right" : "left";
      return movePet({ ...pet, facing }, dtS, CHASE_SPEED, world.columns);
    }
    case "play":
      if (nowMs < activity.untilMs) {
        return pet;
      }
      return world.ball ? start(pet, { kind: "chase" }, nowMs) : nextIdle(pet, nowMs, world.columns, rng);
    case "walk":
      if (nowMs >= activity.untilMs) {
        return nextIdle(pet, nowMs, world.columns, rng);
      }
      return movePet(pet, dtS, WALK_SPEED, world.columns);
    case "sit":
    case "nap":
      return nowMs >= activity.untilMs ? nextIdle(pet, nowMs, world.columns, rng) : pet;
  }
};
var catcherOf = (pets, ball, nowMs) => {
  if (ball.height > 1 || ball.kicks >= BALL_MAX_KICKS || nowMs - ball.lastKickMs < BALL_KICK_COOLDOWN_MS) {
    return -1;
  }
  let best = -1;
  let bestDist = CATCH_DISTANCE;
  pets.forEach((p, i) => {
    if (p.activity.kind !== "chase") {
      return;
    }
    const d = Math.abs(petCenter(p) - ballCenter(ball));
    if (d < bestDist) {
      best = i;
      bestDist = d;
    }
  });
  return best;
};
var kick = (ball, kicker, nowMs, rng) => {
  const away = ballCenter(ball) >= petCenter(kicker) ? 1 : -1;
  return {
    ...ball,
    vx: away * (12 + rng() * 6),
    vh: 5 + rng() * 3,
    kicks: ball.kicks + 1,
    lastKickMs: nowMs
  };
};
var tick = (world, nowMs, rng) => {
  if (nowMs <= world.nowMs) {
    return world;
  }
  const dtS = Math.min(nowMs - world.nowMs, MAX_STEP_MS) / 1000;
  let ball = world.ball ? advanceBall(world.ball, dtS, world.columns) : null;
  if (ball && (nowMs >= ball.expiresMs || ball.kicks >= BALL_MAX_KICKS && nowMs - ball.lastKickMs > 1000)) {
    ball = null;
  }
  const shouldSleep = !world.working && nowMs - world.lastActivityMs >= IDLE_MS;
  let pets = world.pets.map((p) => {
    if (shouldSleep && p.activity.kind !== "sleep") {
      return start(p, { kind: "sleep" }, nowMs);
    }
    return tickPet(p, { ...world, ball }, nowMs, dtS, rng);
  });
  if (ball) {
    const i = catcherOf(pets, ball, nowMs);
    const catcher = pets[i];
    if (catcher) {
      ball = kick(ball, catcher, nowMs, rng);
      pets = pets.map((p, j) => j === i ? start(p, { kind: "play", untilMs: nowMs + PLAY_MS }, nowMs) : p);
    }
  }
  return { ...world, nowMs, ball, pets };
};
var wake = (pet, nowMs) => isAsleep(pet.activity) ? start(pet, { kind: "sit", untilMs: nowMs + 2000 }, nowMs) : pet;
var reconcile = (world, roster, shelf, nowMs, rng) => {
  const pets = roster.pets.flatMap((rp) => {
    const pack = shelf.packs.get(rp.pack);
    if (!pack) {
      return [];
    }
    const existing = world.pets.find((p) => p.id === rp.id);
    if (existing) {
      return [
        existing.name === rp.name && existing.pack === pack ? existing : { ...existing, name: rp.name, pack }
      ];
    }
    return [
      {
        id: rp.id,
        pack,
        name: rp.name,
        x: rng() * maxX(world.columns),
        facing: rng() < 0.5 ? "left" : "right",
        activity: { kind: "sit", untilMs: nowMs + between(rng, 1000, 3000) },
        activitySinceMs: nowMs
      }
    ];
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
        ball: world.ball && { ...world.ball, x: clamp(world.ball.x, 0, ballMaxX(event.columns)) }
      };
    }
    case "roster":
      return reconcile(world, event.roster, event.shelf, event.nowMs, rng);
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
        x: fromLeft ? 0 : ballMaxX(world.columns),
        height: 0,
        vx: (fromLeft ? 1 : -1) * (18 + rng() * 6),
        vh: 0,
        kicks: 0,
        expiresMs: event.nowMs + BALL_LIFETIME_MS,
        lastKickMs: event.nowMs
      };
      const pets = world.pets.map((p) => start(p, { kind: "chase" }, event.nowMs));
      return { ...world, ball, pets, lastActivityMs: event.nowMs };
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
var isStripVisible = (world) => !world.hidden && world.columns >= MIN_COLUMNS_FOR_STRIP;
var scene = (world) => {
  if (!isStripVisible(world)) {
    return { pets: [], ball: null };
  }
  return {
    pets: world.pets.map((p) => {
      const pose = POSE_OF[p.activity.kind];
      const { fps, count } = p.pack.poses[pose];
      const elapsedS = Math.max(0, world.nowMs - p.activitySinceMs) / 1000;
      return {
        id: p.id,
        pack: p.pack,
        column: clamp(Math.round(p.x), 0, maxX(world.columns)),
        pose,
        frame: Math.floor(elapsedS * fps) % Math.max(1, count),
        facing: p.facing
      };
    }),
    ball: world.ball ? {
      column: clamp(Math.round(world.ball.x), 0, world.columns - 1),
      row: world.ball.height >= 0.5 ? 1 : 0
    } : null
  };
};
// ../../packages/core/src/png.ts
var LENGTH_BASE = [
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  10,
  11,
  13,
  15,
  17,
  19,
  23,
  27,
  31,
  35,
  43,
  51,
  59,
  67,
  83,
  99,
  115,
  131,
  163,
  195,
  227,
  258
];
var LENGTH_EXTRA = [
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0
];
var DIST_BASE = [
  1,
  2,
  3,
  4,
  5,
  7,
  9,
  13,
  17,
  25,
  33,
  49,
  65,
  97,
  129,
  193,
  257,
  385,
  513,
  769,
  1025,
  1537,
  2049,
  3073,
  4097,
  6145,
  8193,
  12289,
  16385,
  24577
];
var DIST_EXTRA = [
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13
];
var CODE_LENGTH_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
var buildHuffman = (lengths) => {
  const counts = new Uint16Array(16);
  for (let i = 0;i < lengths.length; i++) {
    counts[lengths[i]]++;
  }
  counts[0] = 0;
  const offsets = new Uint16Array(16);
  for (let len = 1;len < 15; len++) {
    offsets[len + 1] = offsets[len] + counts[len];
  }
  const symbols = new Uint16Array(lengths.length);
  for (let sym = 0;sym < lengths.length; sym++) {
    const len = lengths[sym];
    if (len !== 0) {
      symbols[offsets[len]++] = sym;
    }
  }
  return { counts, symbols };
};
var FIXED_LITERALS = buildHuffman([
  ...new Array(144).fill(8),
  ...new Array(112).fill(9),
  ...new Array(24).fill(7),
  ...new Array(8).fill(8)
]);
var FIXED_DISTANCES = buildHuffman(new Array(30).fill(5));

class Bits {
  data;
  pos;
  bitBuf = 0;
  bitCount = 0;
  constructor(data, start) {
    this.data = data;
    this.pos = start;
  }
  bit() {
    if (this.bitCount === 0) {
      if (this.pos >= this.data.length) {
        throw new Error("png: truncated deflate stream");
      }
      this.bitBuf = this.data[this.pos++];
      this.bitCount = 8;
    }
    const b = this.bitBuf & 1;
    this.bitBuf >>= 1;
    this.bitCount--;
    return b;
  }
  bits(n) {
    let v = 0;
    for (let i = 0;i < n; i++) {
      v |= this.bit() << i;
    }
    return v;
  }
  alignToByte() {
    this.bitCount = 0;
  }
  bytes(n) {
    if (this.pos + n > this.data.length) {
      throw new Error("png: truncated stored block");
    }
    const out = this.data.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
  decode(h) {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1;len < 16; len++) {
      code |= this.bit();
      const count = h.counts[len];
      if (code - count < first) {
        return h.symbols[index + (code - first)];
      }
      index += count;
      first = first + count << 1;
      code <<= 1;
    }
    throw new Error("png: bad huffman code");
  }
}

class Output {
  buf;
  length = 0;
  constructor(sizeHint) {
    this.buf = new Uint8Array(Math.max(1024, sizeHint));
  }
  reserve(extra) {
    if (this.length + extra <= this.buf.length) {
      return;
    }
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.length + extra));
    next.set(this.buf);
    this.buf = next;
  }
  push(byte) {
    this.reserve(1);
    this.buf[this.length++] = byte;
  }
  pushAll(bytes) {
    this.reserve(bytes.length);
    this.buf.set(bytes, this.length);
    this.length += bytes.length;
  }
  copyBack(distance, count) {
    if (distance > this.length) {
      throw new Error("png: bad back-reference");
    }
    this.reserve(count);
    for (let i = 0;i < count; i++) {
      this.buf[this.length] = this.buf[this.length - distance];
      this.length++;
    }
  }
}
var readDynamicTables = (bits) => {
  const hlit = bits.bits(5) + 257;
  const hdist = bits.bits(5) + 1;
  const hclen = bits.bits(4) + 4;
  const codeLengths = new Array(19).fill(0);
  for (let i = 0;i < hclen; i++) {
    codeLengths[CODE_LENGTH_ORDER[i]] = bits.bits(3);
  }
  const lengthCode = buildHuffman(codeLengths);
  const lengths = [];
  while (lengths.length < hlit + hdist) {
    const sym = bits.decode(lengthCode);
    if (sym < 16) {
      lengths.push(sym);
    } else if (sym === 16) {
      const prev = lengths[lengths.length - 1];
      if (prev === undefined) {
        throw new Error("png: repeat with no previous length");
      }
      for (let n = 3 + bits.bits(2);n > 0; n--) {
        lengths.push(prev);
      }
    } else if (sym === 17) {
      for (let n = 3 + bits.bits(3);n > 0; n--) {
        lengths.push(0);
      }
    } else {
      for (let n = 11 + bits.bits(7);n > 0; n--) {
        lengths.push(0);
      }
    }
  }
  return {
    literals: buildHuffman(lengths.slice(0, hlit)),
    distances: buildHuffman(lengths.slice(hlit, hlit + hdist))
  };
};
var inflateZlib = (data, sizeHint = 0) => {
  if (data.length < 2 || (data[0] & 15) !== 8) {
    throw new Error("png: not a zlib stream");
  }
  const bits = new Bits(data, 2);
  const out = new Output(sizeHint);
  for (let last = false;!last; ) {
    last = bits.bit() === 1;
    const type = bits.bits(2);
    if (type === 0) {
      bits.alignToByte();
      const header = bits.bytes(4);
      const len = header[0] | header[1] << 8;
      out.pushAll(bits.bytes(len));
      continue;
    }
    if (type === 3) {
      throw new Error("png: bad deflate block type");
    }
    const { literals, distances } = type === 1 ? { literals: FIXED_LITERALS, distances: FIXED_DISTANCES } : readDynamicTables(bits);
    for (;; ) {
      const sym = bits.decode(literals);
      if (sym < 256) {
        out.push(sym);
      } else if (sym === 256) {
        break;
      } else {
        const li = sym - 257;
        if (li >= LENGTH_BASE.length) {
          throw new Error("png: bad length symbol");
        }
        const length = LENGTH_BASE[li] + bits.bits(LENGTH_EXTRA[li]);
        const di = bits.decode(distances);
        if (di >= DIST_BASE.length) {
          throw new Error("png: bad distance symbol");
        }
        out.copyBack(DIST_BASE[di] + bits.bits(DIST_EXTRA[di]), length);
      }
    }
  }
  return out.buf.subarray(0, out.length);
};
var SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var u32 = (b, at) => (b[at] << 24 | b[at + 1] << 16 | b[at + 2] << 8 | b[at + 3]) >>> 0;
var paeth = (a, b, c) => {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};
var unfilter = (raw, width, height, bpp) => {
  const stride = width * bpp;
  const out = new Uint8Array(stride * height);
  for (let y = 0;y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0;x < stride; x++) {
      const cur = raw[src + x];
      const left = x >= bpp ? out[row + x - bpp] : 0;
      const up = y > 0 ? out[row - stride + x] : 0;
      const upLeft = y > 0 && x >= bpp ? out[row - stride + x - bpp] : 0;
      let v;
      switch (filter) {
        case 0:
          v = cur;
          break;
        case 1:
          v = cur + left;
          break;
        case 2:
          v = cur + up;
          break;
        case 3:
          v = cur + (left + up >> 1);
          break;
        case 4:
          v = cur + paeth(left, up, upLeft);
          break;
        default:
          throw new Error(`png: bad filter ${filter}`);
      }
      out[row + x] = v & 255;
    }
  }
  return out;
};
var pngSize = (bytes) => {
  const isPng = bytes.length >= 24 && SIGNATURE.every((v, i) => bytes[i] === v);
  if (!isPng || String.fromCharCode(...bytes.subarray(12, 16)) !== "IHDR") {
    return null;
  }
  return { width: u32(bytes, 16), height: u32(bytes, 20) };
};
var decodePng = (bytes) => {
  if (bytes.length < 8 || SIGNATURE.some((v, i) => bytes[i] !== v)) {
    throw new Error("png: bad signature");
  }
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat = [];
  for (let pos = 8;pos + 8 <= bytes.length; ) {
    const length = u32(bytes, pos);
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const body = bytes.subarray(pos + 8, pos + 8 + length);
    pos += 12 + length;
    if (type === "IHDR") {
      width = u32(body, 0);
      height = u32(body, 4);
      const depth = body[8];
      const colorType = body[9];
      const interlace = body[12];
      if (depth !== 8 || colorType !== 6 && colorType !== 2 || interlace !== 0) {
        throw new Error(`png: unsupported format (depth ${depth}, color ${colorType}, interlace ${interlace})`);
      }
      channels = colorType === 6 ? 4 : 3;
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
  }
  if (width === 0 || height === 0 || idat.length === 0) {
    throw new Error("png: missing header or data");
  }
  const joined = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  idat.reduce((at, c) => (joined.set(c, at), at + c.length), 0);
  const raw = inflateZlib(joined, (width * channels + 1) * height);
  if (raw.length < (width * channels + 1) * height) {
    throw new Error("png: not enough pixel data");
  }
  const pixels = unfilter(raw, width, height, channels);
  if (channels === 4) {
    return { width, height, rgba: pixels };
  }
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0;i < width * height; i++) {
    rgba[i * 4] = pixels[i * 3];
    rgba[i * 4 + 1] = pixels[i * 3 + 1];
    rgba[i * 4 + 2] = pixels[i * 3 + 2];
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
};
// ../../packages/core/src/cells.ts
var CELL_COLUMNS = 5;
var CELL_ROWS = 2;
var FLIP = {
  "\u258C": "\u2590",
  "\u2590": "\u258C",
  "\u2598": "\u259D",
  "\u259D": "\u2598",
  "\u2596": "\u2597",
  "\u2597": "\u2596",
  "\u259A": "\u259E",
  "\u259E": "\u259A",
  "\u2599": "\u259F",
  "\u259F": "\u2599",
  "\u259B": "\u259C",
  "\u259C": "\u259B",
  "\u25E2": "\u25E3",
  "\u25E3": "\u25E2",
  "\u25E4": "\u25E5",
  "\u25E5": "\u25E4",
  "\u25B6": "\u25C0",
  "\u25C0": "\u25B6",
  "\u25B8": "\u25C2",
  "\u25C2": "\u25B8"
};
var mirrorFrame = (frame) => frame.map((row) => [...row].reverse().map((c) => ({ ...c, ch: FLIP[c.ch] ?? c.ch })));
var BALL_CELL = { ch: "\u25CF", fg: "#ff5d73", bg: null };
var BLANK = { ch: " ", fg: null, bg: null };
var CAT = { ".": null, o: "#f39a3c", s: "#c8641e", k: "#2a1a14", z: "#9ec9ff" };
var DUCK = {
  ".": null,
  y: "#ffd84a",
  d: "#e0a92a",
  b: "#ff7f1e",
  k: "#2b1a12",
  z: "#9ec9ff"
};
var CRAB = {
  ".": null,
  r: "#ea4a3b",
  m: "#6e1b14",
  k: "#271716",
  e: "#efeae9",
  z: "#9ec9ff"
};
var DOG = {
  ".": null,
  b: "#b9602f",
  d: "#8a3e1a",
  m: "#c8743f",
  c: "#3fa7f5",
  k: "#24130a",
  p: "#ff7e8e",
  l: "#e0a27a",
  z: "#9ec9ff"
};
var frame = (pal, glyphs, fg, bg) => glyphs.map((row, r) => [...row].map((ch, i) => ({
  ch,
  fg: pal[fg[r][i]] ?? null,
  bg: pal[bg[r][i]] ?? null
})));
var cat = () => {
  const walkA = frame(CAT, ["\u259A  \u2596\u2597", "\u259D\u259B\u259C\u2022\u2022"], ["s..oo", "sookk"], [".....", "...oo"]);
  const walkB = frame(CAT, ["\u259E  \u2596\u2597", "\u259D\u259C\u259B\u2022\u2022"], ["s..oo", "sookk"], [".....", "...oo"]);
  const sitA = frame(CAT, ["   \u2599\u259F", "\u2597\u259F\u2588\u2022\u2022"], ["...oo", "sookk"], [".....", "...oo"]);
  const sitTail = frame(CAT, ["\u2597  \u2599\u259F", "\u2590\u259F\u2588\u2022\u2022"], ["s..oo", "sookk"], [".....", "...oo"]);
  const sitBlink = frame(CAT, ["   \u2599\u259F", "\u2597\u259F\u2588--"], ["...oo", "sookk"], [".....", "...oo"]);
  const playA = frame(CAT, ["\u2597\u259F \u2596\u2597", "\u259D\u2588\u259C\u2022\u2022"], ["soo.o", "sookk"], [".....", "...oo"]);
  const playB = frame(CAT, ["\u2596\u2599 \u2596\u2597", "\u259D\u259C\u2588\u2022\u2022"], ["soo.o", "sookk"], [".....", "...oo"]);
  return {
    walk: [walkA, walkB],
    sit: [sitA, sitA, sitA, sitA, sitTail, sitTail, sitA, sitA, sitA, sitBlink, sitA, sitA],
    sleep: [frame(CAT, [" zZ\u2596\u2597", "\u2582\u2585\u2586--"], [".zzoo", "sookk"], [".....", "...oo"])],
    play: [playA, playB, playA, playB]
  };
};
var duck = () => {
  const walkA = frame(DUCK, ["\u2596\u2582\u259F\u2022\u2584", "\u259C\u2582\u2588\u259B "], ["yyykb", "yyyy."], ["...y.", ".d..."]);
  const walkB = frame(DUCK, ["\u2582\u2582\u259F\u2022\u2584", "\u259C\u2584\u2588\u259B "], ["yyykb", "yyyy."], ["...y.", ".d..."]);
  const sitA = frame(DUCK, ["\u2582\u2582\u259F\u2022\u2584", "\u259C\u2584\u2588\u259B "], ["yyykb", "yyyy."], ["...y.", ".d..."]);
  const sitTail = frame(DUCK, ["\u2596\u2582\u259F\u2022\u2584", "\u259C\u2584\u2588\u259B "], ["yyykb", "yyyy."], ["...y.", ".d..."]);
  const sitBlink = frame(DUCK, ["\u2582\u2582\u259F\u02D8\u2584", "\u259C\u2584\u2588\u259B "], ["yyykb", "yyyy."], ["...y.", ".d..."]);
  const peck = frame(DUCK, ["\u2596\u2582\u2597  ", "\u259C\u2582\u2588\u2022\u2580"], ["yyy..", "yyykb"], [".....", ".d.y."]);
  return {
    walk: [walkA, walkB],
    sit: [sitA, sitA, sitA, sitA, sitTail, sitTail, sitA, sitA, sitA, sitBlink, sitA, sitA],
    sleep: [frame(DUCK, ["zZ\u2597\u2584 ", "\u259C\u2582\u2588\u02D8\u2580"], ["zzyy.", "yyykb"], [".....", ".d.y."])],
    play: [walkA, peck, walkA, peck]
  };
};
var crab = () => {
  const walkA = frame(CRAB, ["\u2599\u0298 \u0298\u259F", "\u259E \u203F \u259A"], ["re.er", "rmmmr"], [".....", ".rrr."]);
  const walkB = frame(CRAB, ["\u259B\u0298 \u0298\u259C", "\u259A \u203F \u259E"], ["re.er", "rmmmr"], [".....", ".rrr."]);
  const sitBlink = frame(CRAB, ["\u2599- -\u259F", "\u259E \u203F \u259A"], ["re.er", "rmmmr"], [".....", ".rrr."]);
  const swatA = frame(CRAB, ["\u2599\u0298 \u0298\u2597", "\u259E \u203F \u259C"], ["re.er", "rmmmr"], [".....", ".rrr."]);
  const swatB = frame(CRAB, ["\u2596\u0298 \u0298\u259F", "\u259B \u203F \u259A"], ["re.er", "rmmmr"], [".....", ".rrr."]);
  return {
    walk: [walkA, walkB],
    sit: [walkA, walkA, walkA, walkA, walkB, walkB, walkA, walkA, walkA, sitBlink, walkA, walkA],
    sleep: [frame(CRAB, [" \u2596 \u2597z", "\u259F\u1D17\u203F\u1D17\u2599"], [".r.rz", "rkmkr"], [".....", ".rrr."])],
    play: [swatA, swatB, swatA, swatB]
  };
};
var dog = () => {
  const walkA = frame(DOG, ["\u2597 \u2590\u2022\u2584", "\u259C\u2580\u259B\u2580\u2598"], ["b.dkm", "bbbcp"], ["...b.", "....."]);
  const walkB = frame(DOG, ["\u2590 \u2590\u2022\u2584", "\u259B\u2580\u259C\u2580\u2598"], ["b.dkm", "bbbcp"], ["...b.", "....."]);
  const sitA = frame(DOG, ["  \u2590\u2022\u2584", " \u259F\u2588\u2580\u2598"], ["..dkm", ".bbcp"], ["...b.", "....."]);
  const sitTail = frame(DOG, ["  \u2590\u2022\u2584", "\u2597\u259F\u2588\u2580\u2598"], ["..dkm", "bbbcp"], ["...b.", "....."]);
  const sitBlink = frame(DOG, ["  \u2590-\u2584", " \u259F\u2588\u2580\u2598"], ["..dkm", ".bbcp"], ["...b.", "....."]);
  const bow = frame(DOG, ["\u259E\u2584   ", " \u2588\u2590\u2022\u2580"], ["bb...", ".bdkm"], [".....", "...bk"]);
  const lunge = frame(DOG, ["\u2584\u2584\u2584\u2022\u2584", "\u2580  \u259D\u2598"], ["bbckm", "b..bp"], ["...b.", "....."]);
  return {
    walk: [walkA, walkB],
    sit: [sitA, sitA, sitA, sitBlink, sitTail, sitTail, sitA, sitA, sitA, sitA, sitA, sitA],
    sleep: [frame(DOG, [" \u2596\u2597 z", "\u2582\u2586\u2586\u2586-"], [".bb.z", "bbbbk"], [".....", ".lllb"])],
    play: [bow, lunge, bow, lunge]
  };
};
var CELL_ART = {
  cat: cat(),
  duck: duck(),
  crab: crab(),
  dog: dog()
};
var blankCells = (columns, rows) => Array.from({ length: rows }, () => Array.from({ length: columns }, () => BLANK));
var isClear = (c) => c.ch === " " && c.bg === null;
var overlay = (base, top, column, row) => {
  top.forEach((cells, r) => cells.forEach((cell, c) => {
    const target = base[row + r]?.[column + c];
    if (!target || isClear(cell)) {
      return;
    }
    const below = base[row + r][column + c];
    base[row + r][column + c] = cell.bg === null ? { ...cell, bg: below.bg } : cell;
  }));
};
var composeCells = (columns, rows, origin, layers) => {
  const grid = blankCells(columns, rows);
  for (const layer of layers) {
    overlay(grid, layer.frame, layer.column - origin, layer.top);
  }
  return grid;
};

// ../../packages/core/src/compose.ts
var groupOverlaps = (placed) => {
  const byLeft = [...placed].sort((a, b) => a.column - b.column);
  const clusters = [];
  for (const item of byLeft) {
    const last = clusters.at(-1);
    if (last && item.column < last.end) {
      last.end = Math.max(last.end, item.column + item.columns);
      last.ids.add(item.id);
    } else {
      clusters.push({
        column: item.column,
        end: item.column + item.columns,
        ids: new Set([item.id])
      });
    }
  }
  return clusters.map((c) => ({
    column: c.column,
    columns: c.end - c.column,
    items: placed.filter((p) => c.ids.has(p.id))
  }));
};
var over = (dst, src, x0, y0) => {
  for (let sy = 0;sy < src.height; sy++) {
    const dy = y0 + sy;
    if (dy < 0 || dy >= dst.height) {
      continue;
    }
    for (let sx = 0;sx < src.width; sx++) {
      const dx = x0 + sx;
      if (dx < 0 || dx >= dst.width) {
        continue;
      }
      const s = (sy * src.width + sx) * 4;
      const sa = src.rgba[s + 3] / 255;
      if (sa === 0) {
        continue;
      }
      const d = (dy * dst.width + dx) * 4;
      const da = dst.rgba[d + 3] / 255;
      const outA = sa + da * (1 - sa);
      for (let c = 0;c < 3; c++) {
        const sc = src.rgba[s + c];
        const dc = dst.rgba[d + c];
        dst.rgba[d + c] = Math.round((sc * sa + dc * da * (1 - sa)) / outA);
      }
      dst.rgba[d + 3] = Math.round(outA * 255);
    }
  }
};
var composeGroup = (group, rows, bitmapOf) => {
  const first = group.items[0];
  if (!first) {
    throw new Error("compose: empty group");
  }
  const firstBitmap = bitmapOf(first);
  const pxPerColumn = firstBitmap.width / first.columns;
  const pxPerRow = firstBitmap.height / first.rows;
  const out = {
    width: Math.round(group.columns * pxPerColumn),
    height: Math.round(rows * pxPerRow),
    rgba: new Uint8Array(Math.round(group.columns * pxPerColumn) * Math.round(rows * pxPerRow) * 4)
  };
  const groupTop = Math.min(...group.items.map((item) => item.top));
  for (const item of group.items) {
    const bmp = bitmapOf(item);
    over(out, bmp, Math.round((item.column - group.column) * pxPerColumn), Math.round((item.top - groupTop) * pxPerRow));
  }
  return out;
};
var flatten = (bitmap, background) => {
  const rgba = new Uint8Array(bitmap.rgba.length);
  for (let i = 0;i < rgba.length; i += 4) {
    const alpha = bitmap.rgba[i + 3] / 255;
    for (let c = 0;c < 3; c++) {
      const color = bitmap.rgba[i + c];
      rgba[i + c] = Math.round(color * alpha + background[c] * (1 - alpha));
    }
    rgba[i + 3] = 255;
  }
  return { width: bitmap.width, height: bitmap.height, rgba };
};
var placeScene = (scene) => {
  const pets = scene.pets.map((p) => {
    return {
      id: p.id,
      column: p.column,
      columns: CELL_COLUMNS,
      top: 0,
      rows: CELL_ROWS,
      file: pictureKey(p.pack, p.pose, p.facing, p.frame),
      picture: pictureOf(p.pack, p.pose, p.facing, p.frame),
      cells: cellsOf(p.pack, p.pose, p.facing, p.frame),
      pack: p.pack
    };
  });
  const ball = scene.ball ? [
    {
      id: "ball",
      column: scene.ball.column,
      columns: 1,
      top: scene.ball.row === 1 ? 0 : 1,
      rows: 1,
      file: BALL_PATH,
      picture: { from: "file", path: BALL_PATH },
      cells: [[BALL_CELL]],
      pack: null
    }
  ] : [];
  return [...pets, ...ball];
};
// ../../packages/core/src/forceImage.ts
var KITTY_GRAPHICS_TERM_PROGRAMS = new Set([
  "rex",
  "ghostty",
  "kitty",
  "WezTerm",
  "iTerm.app"
]);
// ../../packages/core/src/drawing.ts
var STRIP_ROWS = 2;
var isSingle = (group) => group.items.length === 1;
var groupKey = (group) => isSingle(group) ? `i:${group.items[0]?.id}` : `g:${group.items.map((i) => i.id).join("+")}`;
var frameKey = (group) => group.items.map((i) => `${i.file}@${i.column}`).join("|");
var planDrawing = (world) => {
  const view = scene(world);
  const groups = groupOverlaps(placeScene(view));
  const layoutSig = JSON.stringify([
    world.columns,
    groups.map((g) => [groupKey(g), g.column, g.columns, ...g.items.map((i) => [i.top, i.rows])])
  ]);
  return {
    groups,
    placements: new Map(view.pets.map((p) => [p.id, p])),
    layoutSig
  };
};
var stripCells = (drawing, columns) => composeCells(columns, STRIP_ROWS, 0, drawing.groups.flatMap((group) => group.items.map((item) => ({ column: item.column, top: item.top, frame: item.cells }))));
// ../../packages/core/src/starters.ts
var SIT = { count: 12, fps: 4 };
var SLEEP = { count: 6, fps: 1.9 };
var STARTER_POSES = {
  cat: { walk: { count: 6, fps: 10.2 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  duck: { walk: { count: 6, fps: 8.4 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  crab: { walk: { count: 4, fps: 8.8 }, sit: SIT, sleep: SLEEP, play: { count: 8, fps: 10 } },
  dog: { walk: { count: 6, fps: 12 }, sit: SIT, sleep: SLEEP, play: { count: 16, fps: 20 } }
};
var mapPoses = (source, convert) => ({
  walk: convert(source.walk, "walk"),
  sit: convert(source.sit, "sit"),
  sleep: convert(source.sleep, "sleep"),
  play: convert(source.play, "play")
});
var mirroredPoses = (right) => mapPoses(right, (frames) => frames.map(mirrorFrame));
var buildStarter = (kind) => ({
  id: kind,
  species: kind,
  name: kind[0].toUpperCase() + kind.slice(1),
  emoji: KIND_EMOJI[kind],
  version: 1,
  poses: STARTER_POSES[kind],
  cells: { right: CELL_ART[kind], left: mirroredPoses(CELL_ART[kind]) },
  pictures: { from: "files" },
  behavior: { walkSpeed: WALK_SPEED, play: true }
});
var STARTERS = {
  cat: buildStarter("cat"),
  duck: buildStarter("duck"),
  crab: buildStarter("crab"),
  dog: buildStarter("dog")
};
var starterOf = (kind) => STARTERS[kind];
var STARTER_PACKS = PET_KINDS.map(starterOf);

// ../../packages/core/src/parsePack.ts
var PACK_FORMAT = 1;
var COLOR = /^#[0-9a-f]{6}$/;
var isWidthOne = (ch) => [...ch].length === 1 && ch.codePointAt(0) <= 65535 && !/\p{Emoji_Presentation}/u.test(ch);

class Problem extends Error {
  reason;
  constructor(reason, detail) {
    super(detail);
    this.reason = reason;
  }
}
var bad = (detail) => {
  throw new Problem("unusable", detail);
};
var objectOf = (value, field) => typeof value === "object" && value !== null && !Array.isArray(value) ? value : bad(`${field} is not an object`);
var arrayOf = (value, field) => Array.isArray(value) ? value : bad(`${field} is not an array`);
var textOf = (value, field) => typeof value === "string" && value.trim() !== "" ? value : bad(`${field} is not a text`);
var intOf = (value, field) => typeof value === "number" && Number.isSafeInteger(value) && value >= 1 ? value : bad(`${field} is not a positive integer`);
var positiveOf = (value, field) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : bad(`${field} is not a positive number`);
var playOf = (value) => typeof value === "boolean" ? value : bad("behavior.play is not true or false");
var checkFormat = (value, field) => {
  const format = intOf(value, field);
  if (format > PACK_FORMAT) {
    throw new Problem("too-new", `${field} ${format} is newer than ${PACK_FORMAT}`);
  }
};
var readPoses = (value) => {
  const raw = objectOf(value, "poses");
  return mapPoses({ walk: raw.walk, sit: raw.sit, sleep: raw.sleep, play: raw.play }, (pose, name) => {
    const frames = objectOf(pose, `poses.${name}`);
    const count = intOf(frames.count, `poses.${name}.count`);
    if (count > MAX_POSE_FRAMES) {
      bad(`poses.${name}.count is over ${MAX_POSE_FRAMES}`);
    }
    return {
      count,
      fps: positiveOf(frames.fps, `poses.${name}.fps`)
    };
  });
};
var readRows = (value, field) => {
  const rows = arrayOf(value, field);
  if (rows.length !== 2) {
    bad(`${field} needs 2 rows`);
  }
  return rows.map((row, r) => {
    const chars = [...typeof row === "string" ? row : bad(`${field}[${r}] is not a text`)];
    return chars.length === 5 ? chars : bad(`${field}[${r}] needs 5 characters`);
  });
};
var readSide = (value, side, poses, palette) => {
  const raw = objectOf(value, side);
  const color = (key, field) => {
    const found = key === undefined || !Object.hasOwn(palette, key) ? undefined : palette[key];
    return found === undefined ? bad(`${field} uses ${JSON.stringify(key)} outside the palette`) : found;
  };
  return mapPoses(poses, ({ count }, pose) => {
    const frames = arrayOf(raw[pose], `${side}.${pose}`);
    if (frames.length < 1 || frames.length > count) {
      bad(`${side}.${pose} needs 1 to ${count} frames`);
    }
    return frames.map((entry, i) => {
      const field = `${side}.${pose}[${i}]`;
      const frame = objectOf(entry, field);
      const glyphs = readRows(frame.glyphs, `${field}.glyphs`);
      const fg = readRows(frame.fg, `${field}.fg`);
      const bg = readRows(frame.bg, `${field}.bg`);
      return glyphs.map((row, r) => row.map((ch, c) => {
        if (!isWidthOne(ch)) {
          bad(`${field}.glyphs has ${JSON.stringify(ch)}, which is not one narrow character`);
        }
        return {
          ch,
          fg: color(fg[r]?.[c], `${field}.fg`),
          bg: color(bg[r]?.[c], `${field}.bg`)
        };
      }));
    });
  });
};
var readPalette = (value) => {
  const palette = {};
  for (const [key, color] of Object.entries(objectOf(value, "palette"))) {
    if ([...key].length !== 1) {
      bad(`palette.${key} is not a colour`);
    }
    palette[key] = color === null || typeof color === "string" && COLOR.test(color) ? color : bad(`palette.${key} is not a colour`);
  }
  return palette;
};
var keepSleepUnmirrored = (right) => mapPoses(right, (frames, pose) => pose === "sleep" ? frames : frames.map(mirrorFrame));
var read = (petJson, blocksJson, sheet) => {
  const pet = objectOf(petJson, "pet.json");
  const blocks = objectOf(blocksJson, "blocks.json");
  checkFormat(pet.format, "format");
  checkFormat(blocks.format, "blocks format");
  const species = parseSpecies(textOf(pet.species, "species"));
  const id = parseLibraryId(textOf(pet.id, "id"));
  if (id === null) {
    return bad("id does not match the library grammar");
  }
  if (species === null || id.slice(0, id.lastIndexOf("-")) !== species) {
    return bad("id does not start with its species");
  }
  const box = objectOf(pet.box, "box");
  if (box.columns !== 5 || box.rows !== 2) {
    bad("box is not 5 by 2");
  }
  const facing = pet.facing ?? "right";
  if (facing !== "right" && facing !== "both") {
    return bad("facing is neither right nor both");
  }
  const poses = readPoses(pet.poses);
  const behavior = objectOf(pet.behavior ?? {}, "behavior");
  const palette = readPalette(blocks.palette);
  const right = readSide(blocks.right, "right", poses, palette);
  const emoji = typeof pet.emoji === "string" && pet.emoji.trim() !== "" ? pet.emoji : FALLBACK_EMOJI;
  return {
    id,
    species,
    name: textOf(pet.name, "name"),
    emoji,
    version: intOf(pet.version, "version"),
    poses,
    cells: {
      right,
      left: facing === "both" ? readSide(blocks.left, "left", poses, palette) : keepSleepUnmirrored(right)
    },
    pictures: {
      from: "sheet",
      sheet,
      facing,
      width: Math.max(...POSES.map((pose) => poses[pose].count)) * FRAME.width,
      height: POSES.length * (facing === "both" ? 2 : 1) * FRAME.height
    },
    behavior: {
      walkSpeed: behavior.walkSpeed === undefined ? WALK_SPEED : positiveOf(behavior.walkSpeed, "behavior.walkSpeed"),
      play: behavior.play === undefined ? true : playOf(behavior.play)
    }
  };
};
var parsePack = (petJson, blocksJson, sheet) => {
  try {
    return read(petJson, blocksJson, sheet);
  } catch (error) {
    if (!(error instanceof Problem)) {
      throw error;
    }
    const id = typeof petJson === "object" && petJson !== null && "id" in petJson ? petJson.id : "";
    return { id: typeof id === "string" ? id : "", reason: error.reason, detail: error.message };
  }
};

// ../../packages/core/src/library.ts
var PACK_FILES = ["pet", "blocks", "sheet"];
var PACK_FILE_NAMES = {
  pet: "pet.json",
  blocks: "blocks.json",
  sheet: "sheet.png"
};
var MAX_PACK_BYTES = 2 * 1024 * 1024;
var objectOf2 = (value) => typeof value === "object" && value !== null ? value : null;
var countOf = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 1 ? value : null;
var SHA256 = /^[0-9a-f]{64}$/;
var fileOf = (value) => {
  const raw = objectOf2(value);
  const bytes = countOf(raw?.bytes);
  const sha256 = raw?.sha256;
  return bytes !== null && typeof sha256 === "string" && SHA256.test(sha256) ? { bytes, sha256 } : null;
};
var entryOf = (value) => {
  const raw = objectOf2(value);
  const id = typeof raw?.id === "string" ? parseLibraryId(raw.id) : null;
  const sheet = objectOf2(raw?.sheet);
  const width = countOf(sheet?.width);
  const height = countOf(sheet?.height);
  const files = objectOf2(raw?.files);
  const pet = fileOf(files?.pet);
  const blocks = fileOf(files?.blocks);
  const sheetFile = fileOf(files?.sheet);
  if (!id || !width || !height || !pet || !blocks || !sheetFile) {
    return null;
  }
  return { id, sheet: { width, height }, files: { pet, blocks, sheet: sheetFile } };
};
var parseLibraryIndex = (json) => {
  const raw = objectOf2(json);
  const format = countOf(raw?.format);
  if (!raw || format === null || format > PACK_FORMAT || !Array.isArray(raw.pets)) {
    return null;
  }
  return raw.pets.map(entryOf).filter((entry) => entry !== null);
};
var jsonOf = (bytes) => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return;
  }
};
var UNPLACED = "";
var checkDownload = (entry, files, hashes) => {
  const damaged = (detail) => ({ id: entry.id, reason: "unusable", detail });
  const total = PACK_FILES.reduce((sum, file) => sum + files[file].byteLength, 0);
  if (total > MAX_PACK_BYTES) {
    return damaged(`its files are over ${MAX_PACK_BYTES} bytes`);
  }
  for (const file of PACK_FILES) {
    const listed = entry.files[file];
    if (files[file].byteLength !== listed.bytes || hashes[file] !== listed.sha256) {
      return damaged(`${PACK_FILE_NAMES[file]} does not match the library index`);
    }
  }
  const size = pngSize(files.sheet);
  const sized = (want) => size?.width === want.width && size.height === want.height;
  if (!sized(entry.sheet)) {
    return damaged("sheet.png is not the size the library index gives");
  }
  const pack = parsePack(jsonOf(files.pet), jsonOf(files.blocks), UNPLACED);
  if ("reason" in pack) {
    return { ...pack, id: entry.id };
  }
  if (pack.id !== entry.id) {
    return damaged(`pet.json is for ${pack.id}`);
  }
  if (pack.pictures.from === "sheet" && !sized(pack.pictures)) {
    return damaged("sheet.png does not fit its poses");
  }
  return null;
};

// ../../packages/core/src/shelf.ts
var STARTER_SHELF = {
  packs: new Map(STARTER_PACKS.map((pack) => [pack.id, pack])),
  skipped: []
};
var shelfOf = (installed) => {
  const packs = new Map(STARTER_SHELF.packs);
  const skipped = [];
  for (const files of installed) {
    const pack = parsePack(files.pet, files.blocks, files.sheet);
    if ("reason" in pack) {
      skipped.push(pack);
    } else {
      packs.set(pack.id, pack);
    }
  }
  return { packs, skipped };
};
var isStarter = (id) => PET_KINDS.some((kind) => kind === id);
var choiceOf = (ids) => {
  const [first, ...rest] = ids;
  return first === undefined ? null : [first, ...rest];
};
var resolveAdd = (shelf, what) => {
  const packs = [...shelf.packs.values()];
  if (what === null) {
    return choiceOf(packs.map((pack) => pack.id));
  }
  const named = packs.find((pack) => pack.id === what);
  if (named && !isStarter(named.id)) {
    return [named.id];
  }
  return choiceOf(packs.filter((pack) => pack.species === what).map((pack) => pack.id));
};
var addChoices = (shelf) => {
  const packs = [...shelf.packs.values()];
  const species = [...new Set(packs.map((pack) => pack.species))];
  return [...species, ...packs.filter((pack) => !isStarter(pack.id)).map((pack) => pack.id)];
};
var adoptedIds = (shelf) => [
  ...[...shelf.packs.keys()].filter((id) => !isStarter(id)),
  ...shelf.skipped.map((problem) => problem.id).filter((id) => id !== "")
];

// ../../packages/core/src/runtime.ts
var TICK_MS = 125;
var ROSTER_POLL_TICKS = 16;
var DEFAULT_COLUMNS = 80;
var rosterPathFor = (home, harness) => `${home}/.agent-pets/${harness}/pets.json`;
var createPetRuntime = (io, surface) => {
  let shelf = STARTER_SHELF;
  let world = createWorld(io.now(), DEFAULT_COLUMNS);
  let known = EMPTY_ROSTER;
  let rosterMtimeMs = 0;
  let ticks = 0;
  let libraryIds = null;
  let shelfStamp = null;
  let indexing = false;
  const dispatch = (event) => {
    if (event.type === "roster") {
      known = event.roster;
    }
    world = step(world, event, io.rng);
  };
  const readRoster = async () => {
    try {
      const text = await io.readText(io.rosterPath);
      return text === null ? EMPTY_ROSTER : parseRoster(JSON.parse(text));
    } catch {
      return EMPTY_ROSTER;
    }
  };
  const writeRoster = async (roster) => {
    await io.writeText(io.rosterPath, serializeRoster(roster));
    rosterMtimeMs = await io.mtimeMs(io.rosterPath) ?? 0;
  };
  const syncRoster = async () => {
    const mtime = await io.mtimeMs(io.rosterPath);
    if (mtime === null) {
      if (rosterMtimeMs === 0) {
        const roster = firstRunRoster(io.newId, io.rng);
        await writeRoster(roster);
        dispatch({ type: "roster", roster, shelf, nowMs: io.now() });
      }
      return;
    }
    if (mtime === rosterMtimeMs) {
      return;
    }
    rosterMtimeMs = mtime;
    dispatch({ type: "roster", roster: await readRoster(), shelf, nowMs: io.now() });
  };
  const loadShelf = async () => {
    if (io.library) {
      const stamp = await io.library.stamp?.() ?? null;
      shelf = shelfOf(await io.library.installed());
      shelfStamp = stamp;
    }
  };
  const syncShelf = async () => {
    const stamp = await io.library?.stamp?.();
    if (stamp !== undefined && stamp !== shelfStamp) {
      await loadShelf();
      dispatch({ type: "roster", roster: known, shelf, nowMs: io.now() });
    }
  };
  const readIndex = async (library) => {
    const entries = parseLibraryIndex(await library.index());
    libraryIds = entries?.map((entry) => entry.id) ?? libraryIds;
    return entries;
  };
  const refreshIndex = () => {
    if (!io.library || indexing) {
      return;
    }
    indexing = true;
    readIndex(io.library).catch(() => null).finally(() => {
      indexing = false;
    });
  };
  const download = async (library, what) => {
    const id = parseLibraryId(what);
    if (!id) {
      return "missing";
    }
    const entries = await readIndex(library);
    const entry = entries?.find((e) => e.id === id);
    if (!entries || !entry) {
      return entries ? "missing" : "unreadable";
    }
    const files = await library.fetch(id);
    const hashes = {
      pet: await library.sha256(files.pet),
      blocks: await library.sha256(files.blocks),
      sheet: await library.sha256(files.sheet)
    };
    return { id, files, problem: checkDownload(entry, files, hashes) };
  };
  const adopt = async (what) => {
    if (PET_KINDS.some((kind) => kind === what)) {
      return { outcome: "starter", what };
    }
    const library = io.library;
    const got = library ? await download(library, what).catch(() => null) : null;
    if (!library || got === null) {
      return { outcome: "unreachable" };
    }
    if (got === "missing" || got === "unreadable") {
      return { outcome: got, what };
    }
    if (got.problem) {
      return { outcome: "problem", problem: got.problem };
    }
    const { id } = got;
    const was = shelf.packs.get(id)?.version ?? null;
    const placed = await library.install(id, got.files).then(() => true, () => false);
    if (!placed) {
      return { outcome: "unwritable", id };
    }
    const shelved = await loadShelf().then(() => true, () => false);
    if (!shelved) {
      return { outcome: "unshelved", id };
    }
    const now = shelf.packs.get(id)?.version;
    return now === undefined ? { outcome: "problem", problem: { id, reason: "unusable", detail: "it did not install" } } : { outcome: "installed", id, was, now };
  };
  const unadopt = async (what) => {
    if (PET_KINDS.some((kind) => kind === what)) {
      return { outcome: "starter", what };
    }
    const id = parseLibraryId(what);
    if (!id || !io.library) {
      return { outcome: "unknown", what };
    }
    const installed = adoptedIds(shelf).includes(id);
    try {
      await io.library.uninstall(id);
      await loadShelf();
    } catch {
      return { outcome: "stuck", id };
    }
    return { outcome: "returned", id, installed };
  };
  const absentLine = async (id) => {
    const skipped = shelf.skipped.find((problem) => problem.id === id);
    if (skipped) {
      return skippedLine(skipped);
    }
    if (libraryIds?.includes(id)) {
      return `${id} is not installed. /pet adopt ${id} brings it in.`;
    }
    refreshIndex();
    return `${id} is not installed. If it is a library pet, /pet adopt ${id} brings it in.`;
  };
  const stepOf = async (cmd) => {
    const run = (applied) => {
      return (current) => applyCommand(current, applied, shelf, io.newId, io.rng, surface);
    };
    switch (cmd.type) {
      case "add": {
        const from = resolveAdd(shelf, cmd.what);
        if (from) {
          return run({ type: "add", from, name: cmd.name });
        }
        const id = surface.adopt && cmd.what !== null ? parseLibraryId(cmd.what) : null;
        if (id) {
          return { kind: "log", lines: [await absentLine(id)] };
        }
        const choices = addChoices(shelf);
        const first = choices.length === PET_KINDS.length ? `Pick a kind: ${choices.join(", ")}.` : `No kind ${echoed(cmd.what ?? "")}.`;
        return { kind: "log", lines: [first, ...usageOf(surface, choices).split(`
`)] };
      }
      case "adopt": {
        const adoption = await adopt(cmd.what);
        return (current) => applyAdoption(current, adoption, io.newId, io.rng);
      }
      case "unadopt": {
        const unadoption = await unadopt(cmd.what);
        return (current) => applyUnadoption(current, unadoption);
      }
      default:
        return run(cmd);
    }
  };
  return {
    surface,
    start: async () => {
      await loadShelf().catch(() => {});
      await syncRoster();
    },
    tick: async () => {
      dispatch({ type: "tick", nowMs: io.now() });
      if (++ticks % ROSTER_POLL_TICKS === 0) {
        await syncShelf().catch(() => {});
        await syncRoster().catch(() => {});
      }
    },
    usage: async () => {
      await syncShelf().catch(() => {});
      return usageOf(surface, addChoices(shelf));
    },
    command: async (cmd) => {
      await syncShelf().catch(() => {});
      if (cmd.type === "help") {
        return { kind: "log", lines: helpOf(surface, addChoices(shelf)) };
      }
      const step = await stepOf(cmd);
      if (typeof step !== "function") {
        return step;
      }
      const current = await readRoster();
      const { roster, reply } = step(current);
      if (roster !== current) {
        await writeRoster(roster);
      }
      dispatch({ type: "roster", roster, shelf, nowMs: io.now() });
      if (cmd.type === "ball") {
        dispatch({ type: "throw-ball", nowMs: io.now() });
      }
      return reply;
    },
    activity: () => dispatch({ type: "session-active", nowMs: io.now() }),
    working: (on) => {
      if (on !== world.working) {
        dispatch({ type: "working", working: on, nowMs: io.now() });
      }
    },
    resize: (columns) => {
      if (columns !== world.columns) {
        dispatch({ type: "resize", columns });
      }
    },
    plan: () => planDrawing(world),
    names: () => world.pets.map((p) => p.name),
    choices: (verb) => {
      switch (verb.toLowerCase()) {
        case "add":
          return addChoices(shelf);
        case "adopt":
          if (libraryIds === null && surface.adopt) {
            refreshIndex();
          }
          return libraryIds ?? [];
        case "unadopt":
          return surface.adopt ? adoptedIds(shelf) : [];
        case "rename":
        case "remove":
          return known.pets.map((p) => p.name);
        default:
          return [];
      }
    }
  };
};
// ../../packages/core/src/runs.ts
var runsOf = (row) => {
  const runs = [];
  for (const cell of row) {
    const fg = cell.fg ?? undefined;
    const bg = cell.bg ?? undefined;
    const last = runs.at(-1);
    if (last && last.fg === fg && last.bg === bg) {
      runs[runs.length - 1] = { ...last, text: last.text + cell.ch };
    } else {
      runs.push({ text: cell.ch, fg, bg });
    }
  }
  return runs;
};
// ../../packages/core/src/pet.ts
var runPet = async (runtime, input) => {
  const cmd = parsePetCommand(input ?? "", runtime.surface);
  if ("error" in cmd) {
    return { kind: "log", lines: [cmd.error, ...(await runtime.usage()).split(`
`)] };
  }
  return runtime.command(cmd);
};
var petDescription = (surface) => `Your pets [${subcommandsOf(surface).map((sub) => sub.name).join("|")}]`;
var usageHint = (editorText, surface) => {
  const verb = /^\s*\/pet\s+(\S+)\s/.exec(editorText)?.[1]?.toLowerCase();
  const sub = subcommandsOf(surface).find((s) => s.name === verb && s.args !== "");
  return sub && `/pet ${sub.name} ${sub.args}`;
};
// ../../packages/core/src/sharedLibrary.ts
var LIBRARY_URL = "https://ibizabroker.github.io/agent-pets/library/";
var LIBRARY_TIMEOUT_MS = 15000;
var LEFTOVER_MS = 10 * 60000;
var ATTEMPTS = 3;
var STAMP_FILE = ".stamp";
var libraryDirFor = (home) => `${home}/.agent-pets/library`;
var jsonOf2 = (bytes) => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
};
var sameBytes = (a, b) => a.byteLength === b.byteLength && a.every((byte, i) => byte === b[i]);
var sharedLibrary = (host, home, base = LIBRARY_URL) => {
  const dir = libraryDirFor(home);
  const folder = (id) => `${dir}/${id}`;
  const aside = (kind) => `${dir}/.${kind}-${host.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  let held = new Map;
  let sheets = new Map;
  const readPack = async (from) => {
    const read = (file) => host.read(`${from}/${PACK_FILE_NAMES[file]}`);
    const [pet, blocks, sheet] = await Promise.all([read("pet"), read("blocks"), read("sheet")]);
    return { pet, blocks, sheet };
  };
  const stampOf = (id) => host.read(`${folder(id)}/${STAMP_FILE}`).then((bytes) => new TextDecoder().decode(bytes) || null, () => null);
  const ids = async () => (await host.list(dir)).map(parseLibraryId).filter((id) => id !== null).sort();
  const current = async (id) => {
    for (let attempt = 0;attempt < ATTEMPTS; attempt++) {
      const at = await stampOf(id);
      const kept = held.get(id);
      if (at === null || kept?.at === at) {
        return at === null ? null : kept ?? null;
      }
      const files = await readPack(folder(id)).catch(() => null);
      if (files && await stampOf(id) === at) {
        const sheet = `${folder(id)}/${PACK_FILE_NAMES.sheet}#${at}`;
        const pack = { pet: jsonOf2(files.pet), blocks: jsonOf2(files.blocks), sheet };
        return { at, pack, sheet: files.sheet };
      }
    }
    return null;
  };
  const retire = async (id) => {
    const old = aside("old");
    for (let attempt = 1;; attempt++) {
      try {
        await host.rename(folder(id), old);
        return await host.remove(old);
      } catch (err) {
        if (await host.mtimeMs(folder(id)) === null) {
          return;
        }
        if (attempt === ATTEMPTS) {
          throw err;
        }
      }
    }
  };
  const place = async (staged, id) => {
    for (let attempt = 1;; attempt++) {
      await retire(id);
      try {
        return await host.rename(staged, folder(id));
      } catch (err) {
        if (attempt === ATTEMPTS) {
          throw err;
        }
      }
    }
  };
  const sweep = async () => {
    for (const name of await host.list(dir)) {
      const at = /^\.(new|old)-/.test(name) ? await host.mtimeMs(`${dir}/${name}`) : null;
      if (at !== null && host.now() - at > LEFTOVER_MS) {
        await host.remove(`${dir}/${name}`);
      }
    }
  };
  const isInstalled = async (id, files) => {
    const there = await readPack(folder(id)).catch(() => null);
    return there !== null && await stampOf(id) !== null && PACK_FILES.every((file) => sameBytes(there[file], files[file]));
  };
  return {
    index: async () => JSON.parse(new TextDecoder().decode(await host.get(`${base}index.json`))),
    fetch: async (id) => {
      const get = (file) => host.get(`${base}pets/${id}/${PACK_FILE_NAMES[file]}`);
      const [pet, blocks, sheet] = await Promise.all([get("pet"), get("blocks"), get("sheet")]);
      return { pet, blocks, sheet };
    },
    sha256: host.sha256,
    stamp: async () => {
      const stamps = (await ids()).map(async (id) => `${id}@${await stampOf(id)}`);
      return (await Promise.all(stamps)).join(" ");
    },
    installed: async () => {
      const found = await Promise.all((await ids()).map(async (id) => [id, await current(id)]));
      const next = new Map;
      for (const [id, entry] of found) {
        if (entry) {
          next.set(id, entry);
        }
      }
      const kept = [...held.values(), ...next.values()];
      sheets = new Map(kept.map((entry) => [entry.pack.sheet, entry.sheet]));
      held = next;
      return [...next.values()].map((entry) => entry.pack);
    },
    sheet: (handle) => sheets.get(handle) ?? null,
    install: async (id, files) => {
      if (await isInstalled(id, files)) {
        return;
      }
      const staged = aside("new");
      try {
        for (const file of PACK_FILES) {
          await host.write(`${staged}/${PACK_FILE_NAMES[file]}`, files[file]);
        }
        await host.write(`${staged}/${STAMP_FILE}`, new TextEncoder().encode(staged));
        await place(staged, id);
      } catch (err) {
        await host.remove(staged).catch(() => {});
        throw err;
      }
      await sweep().catch(() => {});
    },
    uninstall: async (id) => {
      await retire(id);
      await sweep().catch(() => {});
    }
  };
};
// ../../packages/core/src/pictures.ts
var SHEETS_MAX = 4;
var blank = ({ width, height }) => ({
  width,
  height,
  rgba: new Uint8Array(width * height * 4)
});
var pictureLoader = (source) => {
  const bitmaps = new Map;
  const sheets = new Map;
  const latest = new Map;
  const cropped = new Map;
  const forget = (handle) => {
    cropped.get(handle)?.forEach((file) => bitmaps.delete(file));
    cropped.delete(handle);
    sheets.delete(handle);
  };
  const supersede = (handle) => {
    const at = handle.lastIndexOf("#");
    const pack = at < 0 ? handle : handle.slice(0, at);
    const old = latest.get(pack);
    if (old !== undefined && old !== handle) {
      forget(old);
    }
    latest.set(pack, handle);
  };
  const sheetOf = (handle) => {
    const known = sheets.get(handle);
    const bytes = known ? null : source.sheet(handle);
    if (!bytes) {
      return known ?? null;
    }
    const sheet = decodePng(bytes);
    sheets.set(handle, sheet);
    if (sheets.size > SHEETS_MAX) {
      sheets.delete(sheets.keys().next().value);
    }
    return sheet;
  };
  return (item) => {
    const known = bitmaps.get(item.file);
    if (known) {
      return known;
    }
    const { picture } = item;
    if (picture.from === "file") {
      const bitmap = decodePng(source.file(picture.path));
      bitmaps.set(item.file, bitmap);
      return bitmap;
    }
    const sheet = sheetOf(picture.sheet);
    if (!sheet) {
      return blank(picture);
    }
    supersede(picture.sheet);
    const bitmap = cropPicture(sheet.rgba, sheet.width, sheet.height, picture);
    bitmaps.set(item.file, bitmap);
    cropped.set(picture.sheet, [...cropped.get(picture.sheet) ?? [], item.file]);
    return bitmap;
  };
};
// ../../packages/core/src/nodeIO.ts
import { createHash } from "crypto";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "fs/promises";
import { homedir } from "os";
import { dirname } from "path";
var newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
var isMissing = (err) => err.code === "ENOENT";
var mtimeMs = (path) => stat(path).then((info) => info.mtimeMs, () => null);
var nodeIO = (harness, home = homedir()) => ({
  readText: (path) => readFile(path, "utf8").catch((err) => {
    if (isMissing(err)) {
      return null;
    }
    throw err;
  }),
  writeText: async (path, text) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  },
  mtimeMs,
  now: Date.now,
  rng: Math.random,
  newId,
  rosterPath: rosterPathFor(home, harness)
});
var download = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(LIBRARY_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`could not read ${url}`);
  }
  const declared = Number(response.headers.get("content-length"));
  if (declared > MAX_PACK_BYTES) {
    await response.body?.cancel();
    throw new Error(`${url} is over ${MAX_PACK_BYTES} bytes`);
  }
  const reader = response.body?.getReader();
  const chunks = [];
  let size = 0;
  for (let read = await reader?.read();read && !read.done; read = await reader?.read()) {
    size += read.value.byteLength;
    if (size > MAX_PACK_BYTES) {
      await reader?.cancel();
      throw new Error(`${url} is over ${MAX_PACK_BYTES} bytes`);
    }
    chunks.push(read.value);
  }
  return Buffer.concat(chunks);
};
var nodeHost = {
  get: download,
  read: (path) => readFile(path),
  write: async (path, bytes) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  },
  list: (dir) => readdir(dir).catch((err) => {
    if (isMissing(err)) {
      return [];
    }
    throw err;
  }),
  mtimeMs,
  rename,
  remove: (path) => rm(path, { recursive: true, force: true }),
  sha256: async (bytes) => createHash("sha256").update(bytes).digest("hex"),
  now: Date.now
};
var nodeLibrary = (home = homedir(), base = LIBRARY_URL) => sharedLibrary(nodeHost, home, base);

// ../../packages/opentui/src/images.ts
import { readFileSync } from "fs";
import { join } from "path";
import { NativeImage } from "@opentui/core";
var CACHE_MAX = 300;
var RETIRE_AFTER_MS = 1000;
var DIALOG_BACKDROP_ALPHA = 150 / 255;
var underDialogBackdrop = (bitmap) => {
  const rgba = bitmap.rgba.slice();
  for (let i = 0;i < rgba.length; i++) {
    if (i % 4 !== 3) {
      rgba[i] = Math.round(rgba[i] * (1 - DIALOG_BACKDROP_ALPHA));
    }
  }
  return { ...bitmap, rgba };
};
var rowsOf = (group) => isSingle(group) ? group.items[0].rows : STRIP_ROWS;
var imageBank = (artDir, sheet = () => null) => {
  const images = new Map;
  const bitmapOf = pictureLoader({ file: (path) => readFileSync(join(artDir, path)), sheet });
  const evict = () => {
    for (const [key, image] of images) {
      if (images.size <= CACHE_MAX) {
        return;
      }
      images.delete(key);
      setTimeout(() => image.dispose(), RETIRE_AFTER_MS);
    }
  };
  return {
    of: (group, background, dimmed) => {
      const key = `${frameKey(group)}#${background?.join(",") ?? ""}#${dimmed}`;
      let image = images.get(key);
      if (!image) {
        const composed = composeGroup(group, rowsOf(group), bitmapOf);
        const flat = background ? flatten(composed, background) : composed;
        const { rgba, width, height } = dimmed ? underDialogBackdrop(flat) : flat;
        image = NativeImage.fromRgba(rgba, width, height);
        images.set(key, image);
        evict();
      }
      return image;
    }
  };
};
// ../../packages/opentui/src/picture.tsx
import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { use as _$use } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { Portal, useTerminalDimensions } from "@opentui/solid";
import { createComputed, createMemo, Index } from "solid-js";
var DIALOG_Z = 3000;
var aboveDialogBackdrop = (layer) => {
  const box = layer;
  box.position = "absolute";
  box.left = 0;
  box.top = 0;
  box.zIndex = DIALOG_Z + 1;
};
var PictureStrip = (props) => {
  const dims = useTerminalDimensions();
  createComputed(() => props.runtime.resize(dims().width));
  const groups = createMemo(() => {
    props.frame();
    return props.runtime.plan().groups;
  });
  let strip;
  const origin = createMemo(() => {
    props.frame();
    return {
      x: strip?.x ?? 0,
      y: strip?.y ?? dims().height - STRIP_ROWS
    };
  });
  return (() => {
    var _el$ = _$createElement("box");
    _$use((box) => strip = box, _el$);
    _$setProp(_el$, "width", "100%");
    _$setProp(_el$, "flexShrink", 0);
    _$insert(_el$, _$createComponent(Portal, {
      ref: aboveDialogBackdrop,
      get children() {
        var _el$2 = _$createElement("box");
        _$setProp(_el$2, "position", "absolute");
        _$setProp(_el$2, "width", 0);
        _$setProp(_el$2, "height", 0);
        _$insert(_el$2, _$createComponent(Index, {
          get each() {
            return groups();
          },
          children: (group) => {
            const image = createMemo(() => props.images.of(group(), props.background(), props.dimmed()));
            const rows = () => rowsOf(group());
            const top = () => isSingle(group()) ? group().items[0].top : 0;
            return (() => {
              var _el$3 = _$createElement("box"), _el$4 = _$createElement("image");
              _$insertNode(_el$3, _el$4);
              _$setProp(_el$3, "position", "absolute");
              _$setProp(_el$4, "protocol", "kitty");
              _$effect((_p$) => {
                var _v$3 = group().column, _v$4 = top(), _v$5 = group().columns, _v$6 = rows(), _v$7 = image(), _v$8 = group().columns, _v$9 = rows();
                _v$3 !== _p$.e && (_p$.e = _$setProp(_el$3, "left", _v$3, _p$.e));
                _v$4 !== _p$.t && (_p$.t = _$setProp(_el$3, "top", _v$4, _p$.t));
                _v$5 !== _p$.a && (_p$.a = _$setProp(_el$3, "width", _v$5, _p$.a));
                _v$6 !== _p$.o && (_p$.o = _$setProp(_el$3, "height", _v$6, _p$.o));
                _v$7 !== _p$.i && (_p$.i = _$setProp(_el$4, "source", _v$7, _p$.i));
                _v$8 !== _p$.n && (_p$.n = _$setProp(_el$4, "width", _v$8, _p$.n));
                _v$9 !== _p$.s && (_p$.s = _$setProp(_el$4, "height", _v$9, _p$.s));
                return _p$;
              }, {
                e: undefined,
                t: undefined,
                a: undefined,
                o: undefined,
                i: undefined,
                n: undefined,
                s: undefined
              });
              return _el$3;
            })();
          }
        }));
        _$effect((_p$) => {
          var _v$ = origin().x, _v$2 = origin().y;
          _v$ !== _p$.e && (_p$.e = _$setProp(_el$2, "left", _v$, _p$.e));
          _v$2 !== _p$.t && (_p$.t = _$setProp(_el$2, "top", _v$2, _p$.t));
          return _p$;
        }, {
          e: undefined,
          t: undefined
        });
        return _el$2;
      }
    }));
    _$effect((_$p) => _$setProp(_el$, "height", groups().length === 0 ? 0 : STRIP_ROWS, _$p));
    return _el$;
  })();
};
// ../../packages/opentui/src/strip.tsx
import { effect as _$effect2 } from "@opentui/solid";
import { insert as _$insert2 } from "@opentui/solid";
import { createComponent as _$createComponent2 } from "@opentui/solid";
import { setProp as _$setProp2 } from "@opentui/solid";
import { createElement as _$createElement2 } from "@opentui/solid";
import { useTerminalDimensions as useTerminalDimensions2 } from "@opentui/solid";
import { createComputed as createComputed2, createMemo as createMemo2, Index as Index2 } from "solid-js";

// ../../packages/opentui/src/spans.ts
var UNCOLOURED = "transparent";
var spansOf = (row) => runsOf(row).map((run) => ({
  text: run.text,
  fg: run.fg ?? UNCOLOURED,
  bg: run.bg ?? UNCOLOURED
}));

// ../../packages/opentui/src/strip.tsx
var Strip = (props) => {
  const dims = useTerminalDimensions2();
  createComputed2(() => props.runtime.resize(dims().width));
  const rows = createMemo2(() => {
    props.frame();
    const drawing = props.runtime.plan();
    return drawing.groups.length === 0 ? [] : stripCells(drawing, dims().width);
  });
  return (() => {
    var _el$ = _$createElement2("box");
    _$setProp2(_el$, "width", "100%");
    _$setProp2(_el$, "flexDirection", "column");
    _$setProp2(_el$, "flexShrink", 0);
    _$insert2(_el$, _$createComponent2(Index2, {
      get each() {
        return rows();
      },
      children: (row) => (() => {
        var _el$2 = _$createElement2("text");
        _$insert2(_el$2, _$createComponent2(Index2, {
          get each() {
            return spansOf(row());
          },
          children: (span) => (() => {
            var _el$3 = _$createElement2("span");
            _$insert2(_el$3, () => span().text);
            _$effect2((_$p) => _$setProp2(_el$3, "style", {
              fg: span().fg,
              bg: span().bg
            }, _$p));
            return _el$3;
          })()
        }));
        return _el$2;
      })()
    }));
    _$effect2((_$p) => _$setProp2(_el$, "height", rows().length, _$p));
    return _el$;
  })();
};
// ../../packages/opentui/src/terminalBackground.ts
var hex = (n) => n.toString(16).padStart(2, "0");
var setBackground = (rgb) => `\x1B]11;rgb:${rgb.map(hex).join("/")}\x1B\\`;
var RESET_BACKGROUND = "\x1B]111\x1B\\";
var terminalBackground = (write) => {
  let current = null;
  const paint = (rgb) => {
    const next = rgb ? setBackground(rgb) : null;
    if (next !== current) {
      write(next ?? RESET_BACKGROUND);
      current = next;
    }
  };
  return { paint, reset: () => paint(null) };
};
// src/tui.tsx
import { join as join2 } from "path";
import { createSignal, Show } from "solid-js";

// src/activity.ts
var watchActivity = (events, pets) => {
  const offs = [
    events.on("session.status", (event) => {
      pets.working(event.properties.status.type !== "idle");
    }),
    events.on("message.updated", (event) => {
      if (event.properties.info.role === "user") {
        pets.activity();
      }
    }),
    events.on("message.part.updated", (event) => {
      const { part } = event.properties;
      if (part.type === "tool" && part.state.status === "running") {
        pets.activity();
      }
    })
  ];
  return () => offs.forEach((off) => off());
};

// src/background.ts
var rendererBackground = (renderer) => terminalBackground((text) => renderer.isDestroyed ? process.stdout.write(text) : renderer.writeOut(text));

// src/menu.tsx
import { createComponent as _$createComponent3 } from "@opentui/solid";

// src/surface.ts
var SURFACE2 = { ...SURFACE, adopt: true };

// src/flow.ts
var argumentsOf = (sub) => sub.args.match(/[<[][^>\]]*[>\]]/g) ?? [];
var addArgsFor = (kinds) => (usageOf(SURFACE2, kinds).split(`
`)[0] ?? "").replace("/pet add ", "");
var rootStep = (kinds) => ({
  title: "/pet",
  options: subcommandsOf(SURFACE2).map((sub) => sub.name === "add" ? { ...sub, args: addArgsFor(kinds) } : sub).map((sub) => ({
    title: sub.args === "" ? sub.name : `${sub.name} ${sub.args}`,
    value: sub,
    description: sub.about
  }))
});
var argStep = (sub, words, choices, loading = false) => {
  const arg = argumentsOf(sub)[words.length - 1];
  if (arg === undefined) {
    return { kind: "run", words };
  }
  const title = `/pet ${words.join(" ")} ${arg}`;
  const optional = arg.startsWith("[");
  if (choices.length === 0) {
    return {
      kind: "prompt",
      title,
      placeholder: loading ? "the library list is still loading, type an id" : optional ? "leave empty for random" : arg
    };
  }
  const options = choices.map((choice) => ({ title: choice, value: choice }));
  return {
    kind: "select",
    title,
    options: optional ? [{ title: "random", value: "" }, ...options] : options
  };
};
var INDEX_WAIT_MS = 5000;
var POLL_MS = 250;
var waitForChoices = async (choicesFor, sleep, limitMs = INDEX_WAIT_MS) => {
  let choices = choicesFor();
  for (let waited = 0;choices.length === 0 && waited < limitMs; waited += POLL_MS) {
    await sleep(POLL_MS);
    choices = choicesFor();
  }
  return choices;
};
var createPetMenu = (deps) => {
  let epoch = 0;
  let shown = 0;
  const present = (screen) => {
    const id = ++shown;
    deps.show(screen, () => {
      if (id === shown) {
        epoch += 1;
      }
    });
  };
  const run = (words) => {
    deps.clear();
    deps.pet(words.join(" "));
  };
  const ask = async (sub, words) => {
    const ticket = ++epoch;
    const next = (word) => word === "" ? run(words) : ask(sub, [...words, word]);
    const known = words.length === 1 ? deps.choicesFor(sub.name) : [];
    const waits = sub.name === "adopt" && words.length === 1 && known.length === 0;
    if (waits) {
      deps.notify("Loading the pet library...");
    }
    const choices = waits ? await waitForChoices(() => deps.choicesFor(sub.name), deps.sleep) : known;
    if (ticket !== epoch) {
      return;
    }
    const step = argStep(sub, words, choices, waits);
    if (step.kind === "run") {
      run(step.words);
    } else if (step.kind === "prompt") {
      present({
        kind: "prompt",
        title: step.title,
        placeholder: step.placeholder,
        confirm: (value) => void next(value.trim()),
        cancel: deps.clear
      });
    } else {
      present({
        kind: "select",
        title: step.title,
        options: step.options,
        pick: (value) => void next(value)
      });
    }
  };
  const open = () => {
    deps.choicesFor("adopt");
    const root = rootStep(deps.choicesFor("add"));
    present({
      kind: "select",
      title: root.title,
      options: root.options.map((row) => ({
        title: row.title,
        value: row.value.name,
        description: row.description
      })),
      pick: (name) => {
        const sub = root.options.find((row) => row.value.name === name)?.value;
        if (sub !== undefined) {
          ask(sub, [sub.name]);
        }
      }
    });
  };
  return { open };
};

// src/menu.tsx
var openPetMenu = (ui, choicesFor, pet) => {
  const render = (screen) => screen.kind === "prompt" ? _$createComponent3(ui.DialogPrompt, {
    get title() {
      return screen.title;
    },
    get placeholder() {
      return screen.placeholder;
    },
    get onConfirm() {
      return screen.confirm;
    },
    get onCancel() {
      return screen.cancel;
    }
  }) : _$createComponent3(ui.DialogSelect, {
    get title() {
      return screen.title;
    },
    get options() {
      return screen.options.map((option) => ({
        ...option
      }));
    },
    onSelect: (option) => screen.pick(option.value)
  });
  createPetMenu({
    choicesFor,
    pet,
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    notify: (message) => ui.toast({
      message,
      variant: "info"
    }),
    clear: () => ui.dialog.clear(),
    show: (screen, onClose) => ui.dialog.replace(() => render(screen), onClose)
  }).open();
};

// src/typed.ts
var typedPetInput = (promptText) => {
  const match = /^\/pet(?:\s+([\s\S]*))?$/.exec(promptText.trim());
  return match ? match[1] ?? "" : null;
};

// src/tui.tsx
var tui = async (api) => {
  const library = nodeLibrary();
  const runtime = createPetRuntime({
    ...nodeIO("kilo"),
    library
  }, SURFACE2);
  await runtime.start();
  const images = imageBank(join2(import.meta.dirname, "art"), library.sheet);
  const blocksOnly = process.env.AGENT_PETS_DRAW === "block";
  const [kitty, setKitty] = createSignal(!blocksOnly && api.renderer.capabilities?.kitty_graphics === true);
  const onCapabilities = (caps) => setKitty(!blocksOnly && caps.kitty_graphics);
  api.renderer.on("capabilities", onCapabilities);
  const dialogOpen = () => api.mode.current() === "modal";
  const background = () => {
    const [r, g, b, a] = api.theme.current.background.toInts();
    return a === 255 ? [r, g, b] : null;
  };
  const terminal = rendererBackground(api.renderer);
  process.once("exit", terminal.reset);
  const [frame, setFrame] = createSignal(0);
  const timer = setInterval(() => {
    terminal.paint(kitty() ? background() : null);
    runtime.tick().catch(() => {});
    setFrame((n) => n + 1);
  }, TICK_MS);
  const typedUsage = () => {
    frame();
    return usageHint(api.renderer.currentFocusedEditor?.plainText ?? "", SURFACE2);
  };
  const usageRow = () => _$createComponent4(Show, {
    get when() {
      return typedUsage();
    },
    children: (usage) => (() => {
      var _el$ = _$createElement3("text");
      _$insert3(_el$, usage);
      _$effect3((_$p) => _$setProp3(_el$, "fg", api.theme.current.textMuted, _$p));
      return _el$;
    })()
  });
  api.slots.register({
    slots: {
      home_prompt_right: usageRow,
      session_prompt_right: usageRow,
      app: () => _$createComponent4(Show, {
        get when() {
          return kitty();
        },
        get fallback() {
          return _$createComponent4(Strip, {
            runtime,
            frame
          });
        },
        get children() {
          return _$createComponent4(PictureStrip, {
            runtime,
            frame,
            images,
            background,
            dimmed: dialogOpen
          });
        }
      })
    }
  });
  const pet = async (input) => {
    const reply = await runPet(runtime, input);
    const message = reply.lines.join(`
`);
    if (reply.kind === "log") {
      api.ui.dialog.replace(() => _$createComponent4(api.ui.DialogAlert, {
        title: "/pet",
        message,
        onConfirm: () => api.ui.dialog.clear()
      }));
    } else {
      api.ui.toast({
        title: "agent-pets",
        message,
        variant: "success"
      });
    }
  };
  api.keymap.registerLayer({
    commands: [{
      name: "agent-pets.pet",
      title: "Pet",
      desc: petDescription(SURFACE2),
      category: "Plugin",
      namespace: "palette",
      slashName: "pet",
      run: () => openPetMenu(api.ui, runtime.choices, (input) => void pet(input))
    }]
  });
  api.keymap.registerLayer({
    mode: "base",
    bindings: [{
      key: "return",
      desc: "Run a typed /pet command",
      cmd: () => {
        const editor = api.renderer.currentFocusedEditor;
        const input = typedPetInput(editor?.plainText ?? "");
        if (editor === null || input === null) {
          return false;
        }
        editor.setText("");
        pet(input);
        return true;
      }
    }]
  });
  const unwatch = watchActivity(api.event, runtime);
  api.lifecycle.onDispose(() => {
    unwatch();
    api.renderer.off("capabilities", onCapabilities);
    clearInterval(timer);
    process.off("exit", terminal.reset);
    terminal.reset();
  });
};
var plugin = {
  id: "agent-pets",
  tui
};
var tui_default = plugin;
export {
  tui_default as default
};
