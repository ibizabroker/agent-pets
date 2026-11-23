import { usageOf } from '@agent-pets/core';
import { SURFACE } from './pet';

const subcommandsOf = (usage: string): string[] =>
  usage
    .replace(/^\/pet /, '')
    .split(' | ')
    .map((part) => part.split(' ')[0]!);

export const PET_HINT = [...usageOf(SURFACE).split('\n').flatMap(subcommandsOf), 'help'].join(
  ' | ',
);

export const wantsPetHint = (draft: string): boolean => /^\/pet\s*$/.test(draft);

export const draftOf = (focused: object | null): string =>
  focused && 'plainText' in focused && typeof focused.plainText === 'string'
    ? focused.plainText
    : '';
