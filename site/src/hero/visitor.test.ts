import { describe, expect, test } from 'bun:test';
import { restingAt, stepVisitor, WALK_SPEED, type Visitor } from './visitor';

const half = () => 0.5;

describe('the crab on the window', () => {
  test('rests, then walks off towards a spot it faces', () => {
    const rested = stepVisitor(restingAt(100), 5000, 800, () => 0.9);
    expect(rested).toEqual({ pose: 'walk', x: 100, target: 720, facing: 'right' });
  });

  test('walks at a steady pace and sits down when it arrives', () => {
    const walking: Visitor = { pose: 'walk', x: 100, target: 50, facing: 'left' };
    const later = stepVisitor(walking, 1000, 800, half);
    expect(later).toEqual({ ...walking, x: 100 - WALK_SPEED });
    const arrived = stepVisitor(later, 1000, 800, half);
    expect(arrived).toMatchObject({ pose: 'sit', x: 50, facing: 'left' });
  });

  test('always walks a real distance, never a shuffle on the spot', () => {
    const next = stepVisitor(restingAt(400), 5000, 800, half);
    expect(next.pose).toBe('walk');
    expect(Math.abs((next as { target: number }).target - 400)).toBeGreaterThanOrEqual(80);
  });

  test('stays on the window when it gets narrower', () => {
    const walking: Visitor = { pose: 'walk', x: 700, target: 780, facing: 'right' };
    const next = stepVisitor(walking, 16, 300, half);
    expect(next.x).toBeLessThanOrEqual(300);
  });
});
