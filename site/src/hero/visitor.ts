import type { Facing } from '@agent-pets/core';

export type Visitor =
  | { readonly pose: 'walk'; readonly x: number; readonly facing: Facing; readonly target: number }
  | { readonly pose: 'sit'; readonly x: number; readonly facing: Facing; readonly restMs: number };

export const WALK_SPEED = 26;
const MIN_REST_MS = 1800;
const MAX_REST_MS = 5000;
const MIN_TRIP = 80;

export const restingAt = (x: number, facing: Facing = 'left'): Visitor => ({
  pose: 'sit',
  x,
  facing,
  restMs: MIN_REST_MS,
});

const pickTarget = (x: number, span: number, random: () => number): number => {
  const target = random() * span;
  if (Math.abs(target - x) >= Math.min(MIN_TRIP, span / 2)) {
    return target;
  }
  return x > span / 2 ? Math.max(0, x - MIN_TRIP) : Math.min(span, x + MIN_TRIP);
};

export const stepVisitor = (
  visitor: Visitor,
  dtMs: number,
  span: number,
  random: () => number,
): Visitor => {
  const x = Math.min(Math.max(visitor.x, 0), span);
  if (visitor.pose === 'sit') {
    const restMs = visitor.restMs - dtMs;
    if (restMs > 0) {
      return { ...visitor, x, restMs };
    }
    const target = pickTarget(x, span, random);
    return { pose: 'walk', x, target, facing: target > x ? 'right' : 'left' };
  }
  const target = Math.min(visitor.target, span);
  const stride = (WALK_SPEED * dtMs) / 1000;
  if (Math.abs(target - x) <= stride) {
    const restMs = MIN_REST_MS + random() * (MAX_REST_MS - MIN_REST_MS);
    return { pose: 'sit', x: target, facing: visitor.facing, restMs };
  }
  return { ...visitor, x: x + Math.sign(target - x) * stride, target };
};
