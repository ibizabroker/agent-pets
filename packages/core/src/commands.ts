import { PET_KINDS, type PetCommand } from './types';

export const MAX_NAME_LENGTH = 16;

type CommandInfo = {
  readonly usage: string;
  readonly about: string;
  readonly needs?: keyof CommandSurface;
  readonly kinds?: readonly string[];
};

const KINDS_WIDTH = 76;

const addUsageOf = (kinds: readonly string[]): string => `/pet add [${kinds.join('|')}] [name]`;
const MAX_ADD_USAGE = addUsageOf(PET_KINDS).length;

const addInfo = (kinds: readonly string[]): CommandInfo => {
  const about = 'Add a pet. Kind and name are random if left out.';
  const usage = addUsageOf(kinds);
  return usage.length <= MAX_ADD_USAGE
    ? { usage, about }
    : { usage: '/pet add [kind] [name]', about, kinds };
};

const kindLines = (kinds: readonly string[]): readonly string[] => {
  const lines: string[] = [];
  let line = '  Kinds:';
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

const commandsFor = (kinds: readonly string[]): readonly CommandInfo[] => [
  addInfo(kinds),
  { usage: '/pet adopt <id>', about: 'Adopt a pet from the library.', needs: 'adopt' },
  {
    usage: '/pet unadopt <id>',
    about: 'Send an adopted pet back to the library.',
    needs: 'adopt',
  },
  { usage: '/pet rename <name> <new name>', about: 'Give a pet a new name.' },
  { usage: '/pet remove <name>', about: 'Send a pet home.' },
  { usage: '/pet list', about: 'Show your pets.' },
  { usage: '/pet ball', about: 'Throw a ball for your pets to chase.' },
  { usage: '/pet hide | show', about: 'Hide the pets, or bring them back.' },
  {
    usage: '/pet force-image [on|off]',
    about: 'Show pets as pictures in terminals like Rex.',
    needs: 'forceImage',
  },
];

export type CommandSurface = { readonly forceImage: boolean; readonly adopt: boolean };

export const SURFACE: CommandSurface = { forceImage: false, adopt: false };
export const CLAUDE_CODE_SURFACE: CommandSurface = { forceImage: true, adopt: false };
export const SITE_SURFACE: CommandSurface = { forceImage: false, adopt: true };

const offered = (surface: CommandSurface, kinds: readonly string[] = PET_KINDS) =>
  commandsFor(kinds).filter((c) => c.needs === undefined || surface[c.needs]);

export const usageOf = (surface: CommandSurface, kinds: readonly string[] = PET_KINDS): string =>
  offered(surface, kinds)
    .flatMap((c) => [c.usage, ...(c.kinds ? kindLines(c.kinds) : [])])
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

export const helpOf = (
  surface: CommandSurface,
  kinds: readonly string[] = PET_KINDS,
): readonly string[] => {
  const commands = offered(surface, kinds);
  const width = Math.max(...commands.map((c) => c.usage.length));
  return [
    'Pet commands:',
    ...commands.flatMap((c) => [
      `${c.usage.padEnd(width)}   ${c.about}`,
      ...(c.kinds ? kindLines(c.kinds) : []),
    ]),
  ];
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
    case 'add': {
      if (rest.length === 0) {
        return { type: 'add', what: null, name: null };
      }
      const what = (rest[0] ?? '').toLowerCase();
      const nameText = rest.slice(1).join(' ');
      if (nameText === '') {
        return { type: 'add', what, name: null };
      }
      const name = validName(nameText);
      return typeof name === 'string' ? { type: 'add', what, name } : name;
    }
    case 'adopt':
    case 'unadopt': {
      if (!surface.adopt) {
        return { error: `Unknown command "${verb}".` };
      }
      const type = verb.toLowerCase() === 'adopt' ? 'adopt' : 'unadopt';
      const [what, ...more] = rest;
      return what && more.length === 0
        ? { type, what: what.toLowerCase() }
        : { error: `Usage: /pet ${type} <id>` };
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
