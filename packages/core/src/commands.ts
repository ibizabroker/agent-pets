import { PET_KINDS, type PetCommand } from './types';

export const MAX_NAME_LENGTH = 16;

type CommandInfo = {
  readonly usage: string;
  readonly about: string;
  readonly forceImage?: true;
};

const COMMANDS: readonly CommandInfo[] = [
  {
    usage: `/pet spawn [${PET_KINDS.join('|')}] [name]`,
    about: 'Add a pet. Kind and name are random if left out.',
  },
  { usage: '/pet rename <name> <new name>', about: 'Give a pet a new name.' },
  { usage: '/pet remove <name>', about: 'Send a pet home.' },
  { usage: '/pet list', about: 'Show your pets.' },
  { usage: '/pet ball', about: 'Throw a ball for your pets to chase.' },
  { usage: '/pet hide | show', about: 'Hide the pets, or bring them back.' },
  {
    usage: '/pet force-image [on|off]',
    about: 'Show pets as pictures in terminals like Rex.',
    forceImage: true,
  },
];

export type CommandSurface = { readonly forceImage: boolean };

const offered = ({ forceImage }: CommandSurface) =>
  COMMANDS.filter((c) => forceImage || !c.forceImage);

export const usageOf = (surface: CommandSurface): string =>
  offered(surface)
    .map((c) => c.usage)
    .join('\n');

export type Subcommand = {
  readonly name: string;
  readonly args: string;
  readonly about: string;
};

export const subcommandsOf = (surface: CommandSurface): readonly Subcommand[] => [
  ...offered(surface).flatMap((c) =>
    c.usage
      .replace(/^\/pet /, '')
      .split(' | ')
      .map((part) => {
        const [name = '', ...args] = part.split(' ');
        return { name, args: args.join(' '), about: c.about };
      }),
  ),
  { name: 'help', args: '', about: 'Show the pet commands.' },
];

export const firstArgumentChoices = (verb: string, pets: readonly string[]): readonly string[] => {
  switch (verb.toLowerCase()) {
    case 'spawn':
      return PET_KINDS;
    case 'rename':
    case 'remove':
      return pets;
    default:
      return [];
  }
};

export const helpOf = (surface: CommandSurface): readonly string[] => {
  const commands = offered(surface);
  const width = Math.max(...commands.map((c) => c.usage.length));
  return ['Pet commands:', ...commands.map((c) => `${c.usage.padEnd(width)}   ${c.about}`)];
};

const isControlCharacter = (ch: string): boolean => {
  const code = ch.codePointAt(0)!;
  return code <= 0x1f || code === 0x7f;
};

const validName = (raw: string): string | { error: string } => {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name === '') {
    return { error: 'Names cannot be empty.' };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Names are at most ${MAX_NAME_LENGTH} characters.` };
  }
  if ([...name].some(isControlCharacter)) {
    return { error: 'Names cannot contain control characters.' };
  }
  return name;
};

export const CLAUDE_CODE_SURFACE: CommandSurface = { forceImage: true };

export const parsePetCommand = (
  args: string,
  surface: CommandSurface = CLAUDE_CODE_SURFACE,
): PetCommand | { error: string } => {
  const text = args.trim();
  if (text === '') {
    return { type: 'help' };
  }
  const [verb = '', ...rest] = text.split(/\s+/);
  const tail = rest.join(' ');

  switch (verb.toLowerCase()) {
    case 'help':
      return { type: 'help' };
    case 'list':
      return { type: 'list' };
    case 'ball':
      return { type: 'ball' };
    case 'hide':
      return { type: 'hide' };
    case 'show':
      return { type: 'show' };
    case 'force-image': {
      if (!surface.forceImage) {
        return { error: `Unknown command "${verb}".` };
      }
      const arg = tail.toLowerCase();
      if (arg === '' || arg === 'on') {
        return { type: 'force-image', enabled: true };
      }
      if (arg === 'off') {
        return { type: 'force-image', enabled: false };
      }
      return { error: 'Usage: /pet force-image [on|off]' };
    }
    case 'spawn': {
      if (rest.length === 0) {
        return { type: 'spawn', kind: null, name: null };
      }
      const kind = PET_KINDS.find((k) => k === (rest[0] ?? '').toLowerCase());
      if (!kind) {
        return { error: `Pick a kind: ${PET_KINDS.join(', ')}.` };
      }
      const nameText = rest.slice(1).join(' ');
      if (nameText === '') {
        return { type: 'spawn', kind, name: null };
      }
      const name = validName(nameText);
      return typeof name === 'string' ? { type: 'spawn', kind, name } : name;
    }
    case 'rename': {
      const [name, ...newParts] = rest;
      if (!name || newParts.length === 0) {
        return { error: 'Usage: /pet rename <name> <new name>' };
      }
      const newName = validName(newParts.join(' '));
      return typeof newName === 'string' ? { type: 'rename', name, newName } : newName;
    }
    case 'remove':
      return tail === '' ? { error: 'Usage: /pet remove <name>' } : { type: 'remove', name: tail };
    default:
      return { error: `Unknown command "${verb}".` };
  }
};
