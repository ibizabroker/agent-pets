import { describe, expect, test } from "bun:test";
import { applyCommand, EMPTY_ROSTER, firstRunRoster, parseRoster, serializeRoster } from "./roster";
import { MAX_PETS, type PetId, type Roster } from "./types";
import { roster, seeded } from "./testkit";

let n = 0;
const newId = () => `id${++n}` as PetId;

describe("parseRoster", () => {
  test("round-trips through serialize", () => {
    const r = roster(["a", "mochi", "Mo"], ["b", "cherry", "Cheri"]);
    expect(parseRoster(JSON.parse(serializeRoster(r)))).toEqual(r);
  });

  test("garbage becomes an empty roster", () => {
    for (const bad of [null, 5, "x", [], { pets: 3 }, { pets: [{ id: 1 }] }]) {
      expect(parseRoster(bad).pets).toEqual([]);
    }
  });

  test("drops bad entries, duplicate names and overflow", () => {
    const parsed = parseRoster({
      hidden: true,
      pets: [
        { id: "1", kind: "mochi", name: "A" },
        { id: "2", kind: "dog", name: "B" },
        { id: "3", kind: "squeaky", name: "a" },
        { id: "4", kind: "cherry", name: "C" },
        { id: "5", kind: "cherry", name: "D" },
        { id: "6", kind: "cherry", name: "E" },
      ],
    });
    expect(parsed.hidden).toBe(true);
    expect(parsed.pets.map((p) => p.name)).toEqual(["A", "C", "D"]);
    expect(parsed.pets.length).toBeLessThanOrEqual(MAX_PETS);
  });
});

describe("applyCommand", () => {
  const rng = seeded(1);

  test("spawn adds a pet with the given or a random unique name", () => {
    const named = applyCommand(EMPTY_ROSTER, { type: "spawn", kind: "squeaky", name: "Quackers" }, newId, rng);
    expect(named.roster.pets[0]).toMatchObject({ kind: "squeaky", name: "Quackers" });
    let r: Roster = EMPTY_ROSTER;
    for (let i = 0; i < MAX_PETS; i++) r = applyCommand(r, { type: "spawn", kind: "mochi", name: null }, newId, rng).roster;
    expect(new Set(r.pets.map((p) => p.name.toLowerCase())).size).toBe(MAX_PETS);
  });

  test("spawn without a name uses the kind's display name unless taken", () => {
    const first = applyCommand(EMPTY_ROSTER, { type: "spawn", kind: "mochi", name: null }, newId, rng);
    expect(first.roster.pets[0]?.name).toBe("Mochi");
    const second = applyCommand(first.roster, { type: "spawn", kind: "mochi", name: null }, newId, rng);
    expect(second.roster.pets[1]?.name).not.toBe("Mochi");
    expect(applyCommand(EMPTY_ROSTER, { type: "spawn", kind: "cherry", name: null }, newId, rng).roster.pets[0]?.name).toBe("Cherry");
  });

  test("enforces MAX_PETS and unique names case-insensitively", () => {
    let r = roster(["a", "mochi", "Mo"], ["b", "cherry", "Cheri"], ["c", "squeaky", "Duck"]);
    const full = applyCommand(r, { type: "spawn", kind: "mochi", name: null }, newId, rng);
    expect(full.roster).toBe(r);
    r = roster(["a", "mochi", "Mo"]);
    const dup = applyCommand(r, { type: "spawn", kind: "cherry", name: "mo" }, newId, rng);
    expect(dup.roster.pets.length).toBe(1);
    expect(dup.reply.lines.join()).toContain("already");
  });

  test("rename and remove look names up case-insensitively", () => {
    const r = roster(["a", "mochi", "Mo"], ["b", "cherry", "Cheri"]);
    const renamed = applyCommand(r, { type: "rename", name: "MO", newName: "Moo" }, newId, rng);
    expect(renamed.roster.pets.map((p) => p.name)).toEqual(["Moo", "Cheri"]);
    expect(renamed.roster.pets[0]?.id).toBe("a" as PetId);
    expect(applyCommand(r, { type: "rename", name: "Mo", newName: "cheri" }, newId, rng).roster).toBe(r);
    expect(applyCommand(r, { type: "remove", name: "cheri" }, newId, rng).roster.pets.map((p) => p.name)).toEqual(["Mo"]);
    const missing = applyCommand(r, { type: "remove", name: "nobody" }, newId, rng).reply;
    expect(missing.kind).toBe("log");
    expect(missing.lines).toEqual(["No pet named nobody.", "Your pets: Mo, Cheri."]);
  });

  test("hide, show and list", () => {
    const r = roster(["a", "mochi", "Mo"]);
    const hidden = applyCommand(r, { type: "hide" }, newId, rng).roster;
    expect(hidden.hidden).toBe(true);
    expect(applyCommand(hidden, { type: "show" }, newId, rng).roster.hidden).toBe(false);
    expect(applyCommand(r, { type: "list" }, newId, rng).reply).toEqual({
      kind: "log",
      lines: ["Your pets (1 of 3):", "🐈 Mo · cat"],
    });
  });
});

test("first run gives exactly one pet: Squeaky the duck", () => {
  const r = firstRunRoster(newId);
  expect(r.pets.map((p) => [p.kind, p.name])).toEqual([["squeaky", "Squeaky"]]);
  expect(r.hidden).toBe(false);
});
