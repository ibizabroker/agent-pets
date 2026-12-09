import {
  IDLE_MS,
  type Activity,
  type Ball,
  type PetState,
  type Pose,
  type Rng,
  type Roster,
  type Scene,
  type World,
  type WorldEvent,
} from './types';
import type { Shelf } from './shelf';

export const MIN_COLUMNS_FOR_STRIP = 40;
export const PET_COLUMNS = 5;

const ROOMIER_SIDE_ODDS = 0.65;
export const WALK_SPEED = 4;
const CHASE_SPEED = 11;
const MAX_STEP_MS = 500;
const BALL_COLUMNS = 1;
const CATCH_DISTANCE = PET_COLUMNS / 2;
export const PLAY_MS = 800;
const BALL_LIFETIME_MS = 15_000;
const BALL_MAX_KICKS = 8;
const BALL_KICK_COOLDOWN_MS = 700;
const BALL_GRAVITY = 14;
const BALL_GROUND_DRAG = 1.6;
const BALL_AIR_DRAG = 0.4;

export const createWorld = (nowMs: number, columns: number): World => ({
  nowMs,
  columns,
  hidden: false,
  pets: [],
  ball: null,
  lastActivityMs: nowMs,
  working: false,
});

const between = (rng: Rng, minMs: number, maxMs: number) => minMs + rng() * (maxMs - minMs);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const maxX = (columns: number) => Math.max(0, columns - PET_COLUMNS);
const isAsleep = (a: Activity) => a.kind === 'sleep' || a.kind === 'nap';

const start = (
  pet: PetState,
  activity: Activity,
  nowMs: number,
  facing = pet.facing,
): PetState => ({
  ...pet,
  activity,
  activitySinceMs: nowMs,
  facing,
});

const nextIdle = (pet: PetState, nowMs: number, columns: number, rng: Rng): PetState => {
  const roll = rng();
  if (roll < 0.5) {
    const moreRoomRight = pet.x < maxX(columns) / 2;
    const towardRoom = rng() < ROOMIER_SIDE_ODDS;
    const facing = moreRoomRight === towardRoom ? 'right' : 'left';
    return start(pet, { kind: 'walk', untilMs: nowMs + between(rng, 2000, 6000) }, nowMs, facing);
  }
  if (roll < 0.9 || pet.activity.kind === 'nap') {
    return start(pet, { kind: 'sit', untilMs: nowMs + between(rng, 2000, 5000) }, nowMs);
  }
  return start(pet, { kind: 'nap', untilMs: nowMs + between(rng, 5000, 9000) }, nowMs);
};

const petCenter = (pet: PetState) => pet.x + PET_COLUMNS / 2;
const ballCenter = (ball: Ball) => ball.x + BALL_COLUMNS / 2;
const ballMaxX = (columns: number) => Math.max(0, columns - BALL_COLUMNS);

const advanceBall = (ball: Ball, dtS: number, columns: number): Ball => {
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

const movePet = (pet: PetState, dtS: number, speed: number, columns: number): PetState => {
  const dir = pet.facing === 'right' ? 1 : -1;
  const x = pet.x + dir * speed * dtS;
  const hi = maxX(columns);
  if (x <= 0) {
    return { ...pet, x: 0, facing: 'right' };
  }
  if (x >= hi) {
    return { ...pet, x: hi, facing: 'left' };
  }
  return { ...pet, x };
};

const tickPet = (pet: PetState, world: World, nowMs: number, dtS: number, rng: Rng): PetState => {
  const { activity } = pet;
  switch (activity.kind) {
    case 'sleep':
      return pet;
    case 'chase': {
      const ball = world.ball;
      if (!ball) {
        return nextIdle(pet, nowMs, world.columns, rng);
      }
      const facing = ballCenter(ball) >= petCenter(pet) ? 'right' : 'left';
      return movePet({ ...pet, facing }, dtS, CHASE_SPEED, world.columns);
    }
    case 'play':
      if (nowMs < activity.untilMs) {
        return pet;
      }
      return world.ball
        ? start(pet, { kind: 'chase' }, nowMs)
        : nextIdle(pet, nowMs, world.columns, rng);
    case 'walk':
      if (nowMs >= activity.untilMs) {
        return nextIdle(pet, nowMs, world.columns, rng);
      }
      return movePet(pet, dtS, WALK_SPEED, world.columns);
    case 'sit':
    case 'nap':
      return nowMs >= activity.untilMs ? nextIdle(pet, nowMs, world.columns, rng) : pet;
  }
};

const catcherOf = (pets: readonly PetState[], ball: Ball, nowMs: number): number => {
  if (
    ball.height > 1 ||
    ball.kicks >= BALL_MAX_KICKS ||
    nowMs - ball.lastKickMs < BALL_KICK_COOLDOWN_MS
  ) {
    return -1;
  }
  let best = -1;
  let bestDist = CATCH_DISTANCE;
  pets.forEach((p, i) => {
    if (p.activity.kind !== 'chase') {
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

const kick = (ball: Ball, kicker: PetState, nowMs: number, rng: Rng): Ball => {
  const away = ballCenter(ball) >= petCenter(kicker) ? 1 : -1;
  return {
    ...ball,
    vx: away * (12 + rng() * 6),
    vh: 5 + rng() * 3,
    kicks: ball.kicks + 1,
    lastKickMs: nowMs,
  };
};

const tick = (world: World, nowMs: number, rng: Rng): World => {
  if (nowMs <= world.nowMs) {
    return world;
  }
  const dtS = Math.min(nowMs - world.nowMs, MAX_STEP_MS) / 1000;

  let ball = world.ball ? advanceBall(world.ball, dtS, world.columns) : null;
  if (
    ball &&
    (nowMs >= ball.expiresMs || (ball.kicks >= BALL_MAX_KICKS && nowMs - ball.lastKickMs > 1000))
  ) {
    ball = null;
  }

  const shouldSleep = !world.working && nowMs - world.lastActivityMs >= IDLE_MS;
  let pets = world.pets.map((p) => {
    if (shouldSleep && p.activity.kind !== 'sleep') {
      return start(p, { kind: 'sleep' }, nowMs);
    }
    return tickPet(p, { ...world, ball }, nowMs, dtS, rng);
  });

  if (ball) {
    const i = catcherOf(pets, ball, nowMs);
    const catcher = pets[i];
    if (catcher) {
      ball = kick(ball, catcher, nowMs, rng);
      pets = pets.map((p, j) =>
        j === i ? start(p, { kind: 'play', untilMs: nowMs + PLAY_MS }, nowMs) : p,
      );
    }
  }
  return { ...world, nowMs, ball, pets };
};

const wake = (pet: PetState, nowMs: number): PetState =>
  isAsleep(pet.activity) ? start(pet, { kind: 'sit', untilMs: nowMs + 2000 }, nowMs) : pet;

const reconcile = (world: World, roster: Roster, shelf: Shelf, nowMs: number, rng: Rng): World => {
  const pets = roster.pets.flatMap((rp): PetState[] => {
    const pack = shelf.packs.get(rp.kind);
    if (!pack) {
      return [];
    }
    const existing = world.pets.find((p) => p.id === rp.id);
    if (existing) {
      return [
        existing.name === rp.name && existing.pack === pack
          ? existing
          : { ...existing, name: rp.name, pack },
      ];
    }
    return [
      {
        id: rp.id,
        pack,
        name: rp.name,
        x: rng() * maxX(world.columns),
        facing: rng() < 0.5 ? 'left' : 'right',
        activity: { kind: 'sit', untilMs: nowMs + between(rng, 1000, 3000) },
        activitySinceMs: nowMs,
      },
    ];
  });
  return { ...world, hidden: roster.hidden, pets };
};

export const step = (world: World, event: WorldEvent, rng: Rng): World => {
  switch (event.type) {
    case 'tick':
      return tick(world, event.nowMs, rng);
    case 'resize': {
      const hi = maxX(event.columns);
      return {
        ...world,
        columns: event.columns,
        pets: world.pets.map((p) => ({ ...p, x: clamp(p.x, 0, hi) })),
        ball: world.ball && { ...world.ball, x: clamp(world.ball.x, 0, ballMaxX(event.columns)) },
      };
    }
    case 'roster':
      return reconcile(world, event.roster, event.shelf, event.nowMs, rng);
    case 'session-active':
      return {
        ...world,
        lastActivityMs: event.nowMs,
        pets: world.pets.map((p) => wake(p, event.nowMs)),
      };
    case 'working':
      return {
        ...world,
        working: event.working,
        lastActivityMs: event.nowMs,
        pets: event.working ? world.pets.map((p) => wake(p, event.nowMs)) : world.pets,
      };
    case 'throw-ball': {
      const fromLeft = rng() < 0.5;
      const ball: Ball = {
        x: fromLeft ? 0 : ballMaxX(world.columns),
        height: 0,
        vx: (fromLeft ? 1 : -1) * (18 + rng() * 6),
        vh: 0,
        kicks: 0,
        expiresMs: event.nowMs + BALL_LIFETIME_MS,
        lastKickMs: event.nowMs,
      };
      const pets = world.pets.map((p) => start(p, { kind: 'chase' }, event.nowMs));
      return { ...world, ball, pets, lastActivityMs: event.nowMs };
    }
  }
};

const POSE_OF: Readonly<Record<Activity['kind'], Pose>> = {
  walk: 'walk',
  chase: 'walk',
  sit: 'sit',
  nap: 'sleep',
  sleep: 'sleep',
  play: 'play',
};

export const isStripVisible = (world: World): boolean =>
  !world.hidden && world.columns >= MIN_COLUMNS_FOR_STRIP;

export const scene = (world: World): Scene => {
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
        facing: p.facing,
      };
    }),
    ball: world.ball
      ? {
          column: clamp(Math.round(world.ball.x), 0, world.columns - 1),
          row: world.ball.height >= 0.5 ? 1 : 0,
        }
      : null,
  };
};
