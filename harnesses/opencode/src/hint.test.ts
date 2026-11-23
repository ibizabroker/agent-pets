import { describe, expect, test } from 'bun:test';
import { draftOf, PET_HINT, wantsPetHint } from './hint';

describe('pet hint', () => {
  test('lists every OpenCode subcommand, without force-image', () => {
    expect(PET_HINT).toBe('spawn | rename | remove | list | ball | hide | show | help');
  });

  test('shows while /pet has no argument yet', () => {
    expect(wantsPetHint('/pet')).toBe(true);
    expect(wantsPetHint('/pet ')).toBe(true);
    expect(wantsPetHint('/pet spawn')).toBe(false);
    expect(wantsPetHint('/petting')).toBe(false);
    expect(wantsPetHint('hello')).toBe(false);
  });

  test('reads the draft only from a focused edit buffer', () => {
    expect(draftOf({ plainText: '/pet ' })).toBe('/pet ');
    expect(draftOf({})).toBe('');
    expect(draftOf(null)).toBe('');
  });
});
