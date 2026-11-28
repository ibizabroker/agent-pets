import { describe, expect, test } from 'bun:test';
import { typedPetInput } from './typed';

describe('typedPetInput', () => {
  test('a typed /pet line gives its arguments', () => {
    expect(typedPetInput('/pet add cat Kiki')).toBe('add cat Kiki');
    expect(typedPetInput('  /pet   rename Kiki Momo  ')).toBe('rename Kiki Momo');
    expect(typedPetInput('/pet')).toBe('');
    expect(typedPetInput('/pet ')).toBe('');
  });

  test('anything else is left for Kilo to send', () => {
    expect(typedPetInput('/petx add')).toBeNull();
    expect(typedPetInput('/pets')).toBeNull();
    expect(typedPetInput('tell me about /pet add')).toBeNull();
    expect(typedPetInput('')).toBeNull();
  });
});
