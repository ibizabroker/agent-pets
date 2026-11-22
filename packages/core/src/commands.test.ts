import { describe, expect, test } from "bun:test";
import { parsePetCommand } from "./commands";

describe("parsePetCommand", () => {
  test("empty and help show help", () => {
    expect(parsePetCommand("")).toEqual({ type: "help" });
    expect(parsePetCommand("  help ")).toEqual({ type: "help" });
  });

  test("species aliases map to the kind", () => {
    for (const [word, kind] of [["cat", "mochi"], ["duck", "squeaky"], ["crab", "cherry"], ["Mochi", "mochi"], ["CHERRY", "cherry"]] as const) {
      expect(parsePetCommand(`spawn ${word}`)).toEqual({ type: "spawn", kind, name: null });
    }
  });

  test("spawn takes an optional name, spaces allowed", () => {
    expect(parsePetCommand("spawn duck Quackers")).toEqual({ type: "spawn", kind: "squeaky", name: "Quackers" });
    expect(parsePetCommand("spawn duck Sir  Quacks")).toEqual({ type: "spawn", kind: "squeaky", name: "Sir Quacks" });
  });

  test("force-image defaults to on and takes on or off", () => {
    expect(parsePetCommand("force-image")).toEqual({ type: "force-image", enabled: true });
    expect(parsePetCommand("force-image on")).toEqual({ type: "force-image", enabled: true });
    expect(parsePetCommand("Force-Image OFF")).toEqual({ type: "force-image", enabled: false });
    expect("error" in (parsePetCommand("force-image maybe") as object)).toBe(true);
  });

  test("bad input returns an error", () => {
    expect("error" in (parsePetCommand("spawn dog") as object)).toBe(true);
    expect("error" in (parsePetCommand("spawn") as object)).toBe(true);
    expect("error" in (parsePetCommand("rename Mochi") as object)).toBe(true);
    expect("error" in (parsePetCommand("remove") as object)).toBe(true);
    expect("error" in (parsePetCommand("dance") as object)).toBe(true);
    expect("error" in (parsePetCommand("spawn cat " + "x".repeat(40)) as object)).toBe(true);
  });

  test("rename, remove and the simple verbs", () => {
    expect(parsePetCommand("rename Mochi Mo Mo")).toEqual({ type: "rename", name: "Mochi", newName: "Mo Mo" });
    expect(parsePetCommand("remove Mochi")).toEqual({ type: "remove", name: "Mochi" });
    for (const t of ["list", "ball", "hide", "show"] as const) expect(parsePetCommand(t)).toEqual({ type: t });
  });
});
