import { describe, expect, test } from 'bun:test';
import { typedPetInput } from './typed';

describe('typedPetInput', () => {
  test('a typed /pet line gives its arguments', () => {
    expect(typedPetInput('/pet spawn cat Kiki')).toBe('spawn cat Kiki');
    expect(typedPetInput('  /pet   rename Kiki Momo  ')).toBe('rename Kiki Momo');
    expect(typedPetInput('/pet')).toBe('');
    expect(typedPetInput('/pet ')).toBe('');
  });

  test('anything else is left for Kilo to send', () => {
    expect(typedPetInput('/petx spawn')).toBeNull();
    expect(typedPetInput('/pets')).toBeNull();
    expect(typedPetInput('tell me about /pet spawn')).toBeNull();
    expect(typedPetInput('')).toBeNull();
  });
});
