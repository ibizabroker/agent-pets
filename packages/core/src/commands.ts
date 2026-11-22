import { PET_KINDS, type PetCommand } from './types';

export const MAX_NAME_LENGTH = 16;

/** Every /pet command with a one-line description. USAGE and HELP are both drawn from it. */
const COMMANDS: readonly { readonly usage: string; readonly about: string }[] = [
  {
    usage: '/pet spawn [cat|duck|crab] [name]',
    about: 'Add a pet. Kind and name are random if left out.',
  },
  { usage: '/pet rename <name> <new name>', about: 'Give a pet a new name.' },
  { usage: '/pet remove <name>', about: 'Send a pet home.' },
  { usage: '/pet list', about: 'Show your pets.' },
  { usage: '/pet ball', about: 'Throw a ball for your pets to chase.' },
  { usage: '/pet hide | show', about: 'Hide the pets, or bring them back.' },
  { usage: '/pet force-image [on|off]', about: 'Show pets as pictures in terminals like Rex.' },
];

export const USAGE = COMMANDS.map((c) => c.usage).join('\n');

const usageWidth = Math.max(...COMMANDS.map((c) => c.usage.length));
/** /pet help: each command with its description in an aligned column. */
export const HELP: readonly string[] = [
  'Pet commands:',
  ...COMMANDS.map((c) => `${c.usage.padEnd(usageWidth)}   ${c.about}`),
];

const validName = (raw: string): string | { error: string } => {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name === '') {
    return { error: 'Names cannot be empty.' };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { error: `Names are at most ${MAX_NAME_LENGTH} characters.` };
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(name)) {
    return { error: 'Names cannot contain control characters.' };
  }
  return name;
};

export const parsePetCommand = (args: string): PetCommand | { error: string } => {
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
