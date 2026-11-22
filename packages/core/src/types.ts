export const SPECIES = ["cat", "duck", "crab"] as const;
export type Species = (typeof SPECIES)[number];

export const PET_KINDS = ["mochi", "squeaky", "cherry"] as const;
export type PetKind = (typeof PET_KINDS)[number];

/** What a person sees for each kind: display name, species word and emoji. */
export const KIND_INFO: Readonly<Record<PetKind, { readonly displayName: string; readonly species: Species; readonly emoji: string }>> = {
  mochi: { displayName: "Mochi", species: "cat", emoji: "🐈" },
  squeaky: { displayName: "Squeaky", species: "duck", emoji: "🦆" },
  cherry: { displayName: "Cherry", species: "crab", emoji: "🦀" },
};

export const POSES = ["walk", "sit", "sleep", "play"] as const;
export type Pose = (typeof POSES)[number];

export type Facing = "left" | "right";

/** One looping animation: `count` PNG frames per facing, at `fps`. Files live at `framePath(...)`. */
export type PoseFrames = { readonly fps: number; readonly count: number };

/** `<kind>/<pose>-<facing>-<index>.png`, relative to an art directory that holds `art.json`. */
export const framePath = (kind: PetKind, pose: Pose, facing: Facing, index: number): string =>
  `${kind}/${pose}-${facing}-${index}.png`;

export const BALL_PATH = "ball.png";

/** Art for one pet kind. @agent-pets/sprites writes these, keyed by kind, to `art.json` beside the PNGs. */
export type PetArt = {
  readonly kind: PetKind;
  readonly species: Species;
  readonly displayName: string;
  /** Shown where a terminal cannot draw images. */
  readonly emoji: string;
  /** The terminal cell box every frame is drawn into. */
  readonly box: { readonly columns: number; readonly rows: number };
  readonly poses: Readonly<Record<Pose, PoseFrames>>;
};

export type ArtManifest = { readonly version: 1; readonly pets: Readonly<Record<PetKind, PetArt>> };

export type PetId = string & { readonly __brand: "PetId" };

/** A pet the person owns. Persisted at ~/.agent-pets/pets.json and shared by every session and harness. */
export type RosterPet = { readonly id: PetId; readonly kind: PetKind; readonly name: string };

export const MAX_PETS = 3;

export type Roster = {
  readonly version: 1;
  readonly hidden: boolean;
  readonly pets: readonly RosterPet[];
};

/** What a pet is doing right now. Times are absolute milliseconds. */
export type Activity =
  | { readonly kind: "walk"; readonly untilMs: number }
  | { readonly kind: "sit"; readonly untilMs: number }
  | { readonly kind: "nap"; readonly untilMs: number }
  | { readonly kind: "sleep" }
  | { readonly kind: "chase" }
  | { readonly kind: "play"; readonly untilMs: number };

export type PetState = {
  readonly id: PetId;
  readonly kind: PetKind;
  readonly name: string;
  /** Left edge, in terminal columns (fractional; harnesses round). */
  readonly x: number;
  readonly facing: Facing;
  readonly activity: Activity;
  readonly activitySinceMs: number;
  /** The name shows beside the pet until this time. */
  readonly labelUntilMs: number;
};

export type Ball = {
  /** Center, in columns. */
  readonly x: number;
  /** Height above the ground, in rows. */
  readonly height: number;
  readonly vx: number;
  readonly vh: number;
  readonly kicks: number;
  readonly expiresMs: number;
  readonly lastKickMs: number;
};

/** One session's in-memory scene. */
export type World = {
  readonly nowMs: number;
  readonly columns: number;
  readonly hidden: boolean;
  readonly pets: readonly PetState[];
  readonly ball: Ball | null;
  /** Last prompt, tool call, or turn event. Pets fall asleep after IDLE_MS without one. */
  readonly lastActivityMs: number;
  readonly working: boolean;
};

export const IDLE_MS = 3 * 60_000;

export type WorldEvent =
  | { readonly type: "tick"; readonly nowMs: number }
  | { readonly type: "resize"; readonly columns: number }
  | { readonly type: "roster"; readonly roster: Roster; readonly nowMs: number }
  | { readonly type: "session-active"; readonly nowMs: number }
  | { readonly type: "working"; readonly working: boolean; readonly nowMs: number }
  | { readonly type: "throw-ball"; readonly nowMs: number };

/** A random source in [0, 1). Injected so the reducer stays pure and testable. */
export type Rng = () => number;

/** What a harness draws for one pet. */
export type Placement = {
  readonly id: PetId;
  readonly kind: PetKind;
  readonly column: number;
  readonly pose: Pose;
  readonly frame: number;
  readonly facing: Facing;
  readonly label: string | null;
};

export type Scene = {
  readonly pets: readonly Placement[];
  /** `row` 0 is the bottom row of the strip. */
  readonly ball: { readonly column: number; readonly row: 0 | 1 } | null;
};

/** A parsed `/pet` command. */
export type PetCommand =
  | { readonly type: "spawn"; readonly kind: PetKind; readonly name: string | null }
  | { readonly type: "rename"; readonly name: string; readonly newName: string }
  | { readonly type: "remove"; readonly name: string }
  | { readonly type: "list" }
  | { readonly type: "ball" }
  | { readonly type: "hide" }
  | { readonly type: "show" }
  | { readonly type: "force-image"; readonly enabled: boolean }
  | { readonly type: "help" };
