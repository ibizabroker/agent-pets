import { describe, expect, test } from 'bun:test';
import { HOLD_MS, showingAt } from './cycle';

const pet = {
  poses: {
    walk: { count: 6, fps: 10 },
    sit: { count: 12, fps: 4 },
    sleep: { count: 6, fps: 2 },
    play: { count: 8, fps: 10 },
  },
};

describe('showingAt', () => {
  test('starts on the first frame of walk', () => {
    expect(showingAt(pet, 0)).toEqual({ pose: 'walk', frame: 0 });
  });

  test('holds each pose for 3.2 s in walk, sit, sleep, play order, then repeats', () => {
    const poses = [0, 1, 2, 3, 4, 5].map((step) => showingAt(pet, step * HOLD_MS).pose);
    expect(poses).toEqual(['walk', 'sit', 'sleep', 'play', 'walk', 'sit']);
    expect(showingAt(pet, HOLD_MS - 1).pose).toBe('walk');
  });

  test('counts frames from the start of the pose and wraps at its frame count', () => {
    expect(showingAt(pet, 250).frame).toBe(2);
    expect(showingAt(pet, 650).frame).toBe(0);
    expect(showingAt(pet, HOLD_MS + 500)).toEqual({ pose: 'sit', frame: 2 });
    expect(showingAt(pet, 2 * HOLD_MS + 1000)).toEqual({ pose: 'sleep', frame: 2 });
  });

  test('stays on frame 0 for a pose with no frames', () => {
    const empty = { poses: { ...pet.poses, walk: { count: 0, fps: 10 } } };
    expect(showingAt(empty, 1000).frame).toBe(0);
  });
});
