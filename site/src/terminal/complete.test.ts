import { describe, expect, test } from 'bun:test';
import { completionsFor, usageFor } from './complete';

const PETS = (verb: string): string[] => {
  switch (verb) {
    case 'add':
      return ['cat', 'duck', 'crab', 'dog'];
    case 'adopt':
      return ['cat-1', 'cat-2', 'cat-3'];
    case 'unadopt':
      return ['cat-2'];
    case 'rename':
    case 'remove':
      return ['Mochi', 'Noodle', 'Squeaky'];
    default:
      return [];
  }
};
const values = (text: string) => completionsFor(text, PETS).map((c) => c.value);

describe('completionsFor', () => {
  test('a slash offers /pet', () => {
    expect(values('/')).toEqual(['/pet ']);
    expect(values('/PE')).toEqual(['/pet ']);
    expect(values('/pex')).toEqual([]);
    expect(values('pet')).toEqual([]);
  });

  test('after /pet it offers every subcommand with its usage', () => {
    const offered = completionsFor('/pet ', PETS);
    expect(offered.map((c) => c.label)).toEqual([
      'add [cat|duck|crab|dog] [name]',
      'adopt <id>',
      'unadopt <id>',
      'rename <name> <new name>',
      'remove <name>',
      'list',
      'ball',
      'hide',
      'show',
      'help',
    ]);
    expect(offered.every((c) => c.about !== '')).toBe(true);
  });

  test('a partial verb narrows the list, and a verb that takes arguments leaves a space', () => {
    expect(values('/pet re')).toEqual(['/pet rename ', '/pet remove ']);
    expect(values('/pet b')).toEqual(['/pet ball']);
  });

  test('a finished verb offers its first argument', () => {
    expect(values('/pet add ')).toEqual([
      '/pet add cat ',
      '/pet add duck ',
      '/pet add crab ',
      '/pet add dog ',
    ]);
    expect(values('/pet remove n')).toEqual(['/pet remove Noodle']);
    expect(values('/pet rename S')).toEqual(['/pet rename Squeaky ']);
  });

  test('adopt completes with library ids and unadopt with installed ones', () => {
    expect(values('/pet a')).toEqual(['/pet add ', '/pet adopt ']);
    expect(values('/pet adopt ')).toEqual([
      '/pet adopt cat-1',
      '/pet adopt cat-2',
      '/pet adopt cat-3',
    ]);
    expect(values('/pet adopt cat-2')).toEqual([]);
    expect(values('/pet un')).toEqual(['/pet unadopt ']);
    expect(values('/pet unadopt c')).toEqual(['/pet unadopt cat-2']);
  });

  test('the usage hint names adopt', () => {
    expect(usageFor('/pet adopt ')).toBe('/pet adopt <id>');
    expect(usageFor('/pet unadopt ')).toBe('/pet unadopt <id>');
    expect(usageFor('/pet list ')).toBeUndefined();
  });

  test('/pet describes itself with the commands the site offers', () => {
    expect(completionsFor('/pe', PETS)[0]?.about).toContain('adopt|unadopt');
  });

  test('nothing is offered once the word is complete or past the first argument', () => {
    expect(values('/pet list')).toEqual([]);
    expect(values('/pet ball ')).toEqual([]);
    expect(values('/pet remove Mochi')).toEqual([]);
    expect(values('/pet rename Mochi B')).toEqual([]);
  });
});
