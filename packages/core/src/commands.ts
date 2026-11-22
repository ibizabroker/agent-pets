import type { PetCommand, PetKind } from "./types";

export const MAX_NAME_LENGTH = 16;

const KIND_ALIASES: Readonly<Record<string, PetKind>> = {
  mochi: "mochi",
  cat: "mochi",
  squeaky: "squeaky",
  duck: "squeaky",
  cherry: "cherry",
  crab: "cherry",
};

export const USAGE = [
  "/pet spawn <mochi|squeaky|cherry|cat|duck|crab> [name]",
  "/pet rename <name> <new name>",
  "/pet remove <name>",
  "/pet list",
  "/pet ball",
  "/pet hide | show",
  "/pet force-image [on|off]",
  "/pet help",
].join("\n");

const validName = (raw: string): string | { error: string } => {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name === "") return { error: "Names cannot be empty." };
  if (name.length > MAX_NAME_LENGTH) return { error: `Names are at most ${MAX_NAME_LENGTH} characters.` };
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(name)) return { error: "Names cannot contain control characters." };
  return name;
};

export const parsePetCommand = (args: string): PetCommand | { error: string } => {
  const text = args.trim();
  if (text === "") return { type: "help" };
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
      const arg = tail.toLowerCase();
      if (arg === "" || arg === "on") return { type: "force-image", enabled: true };
      if (arg === "off") return { type: "force-image", enabled: false };
      return { error: "Usage: /pet force-image [on|off]" };
    }
    case "spawn": {
      const kind = KIND_ALIASES[(rest[0] ?? "").toLowerCase()];
      if (!kind) return { error: `Pick a species: mochi (cat), squeaky (duck) or cherry (crab).` };
      const nameText = rest.slice(1).join(" ");
      if (nameText === "") return { type: "spawn", kind, name: null };
      const name = validName(nameText);
      return typeof name === "string" ? { type: "spawn", kind, name } : name;
    }
    case "rename": {
      const [name, ...newParts] = rest;
      if (!name || newParts.length === 0) return { error: "Usage: /pet rename <name> <new name>" };
      const newName = validName(newParts.join(" "));
      return typeof newName === "string" ? { type: "rename", name, newName } : newName;
    }
    case "remove":
      return tail === "" ? { error: "Usage: /pet remove <name>" } : { type: "remove", name: tail };
    default:
      return { error: `Unknown command "${verb}".` };
  }
};
