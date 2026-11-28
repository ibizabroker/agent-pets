import type { Facing, PetKind, Pose } from '@agent-pets/core';
import { ART, frameUrl } from '../shared/art';
import type { Site } from '../shared/site';
import { restingAt, stepVisitor, type Visitor } from './visitor';
import './hero.css';

const PICTURE_WIDTH = 50;
const VISITOR = 'crab';
const SLEEPER = 'cat';
const LEDGE_INSET = 18;

const frameAt = (kind: PetKind, pose: Pose, ms: number) => {
  const { fps, count } = ART.pets[kind].poses[pose];
  return Math.floor((ms / 1000) * fps) % count;
};

const picture = (doc: Document) => {
  const img = doc.createElement('img');
  img.width = PICTURE_WIDTH;
  img.height = 42;
  img.alt = '';
  img.draggable = false;
  return img;
};

const preload = (kind: PetKind, poses: readonly Pose[], facings: readonly Facing[]) => {
  for (const pose of poses) {
    for (const facing of facings) {
      for (let i = 0; i < ART.pets[kind].poses[pose].count; i++) {
        new Image().src = frameUrl(kind, pose, facing, i);
      }
    }
  }
};

const show = (img: HTMLImageElement, url: string) => {
  if (img.getAttribute('src') !== url) {
    img.src = url;
  }
};

export const mountHero = (root: HTMLElement, site: Site): void => {
  const doc = root.ownerDocument;
  const perch = root.querySelector<HTMLElement>('[data-hero="perch"]');
  const ledge = root.querySelector<HTMLElement>('[data-hero="ledge"]');
  if (perch === null || ledge === null) {
    throw new Error('index.html has no hero perch or ledge');
  }

  const sleeper = picture(doc);
  sleeper.className = 'hero-sleeper';
  perch.append(sleeper);

  const command = `/pet spawn ${VISITOR}`;
  const visitorButton = doc.createElement('button');
  visitorButton.type = 'button';
  visitorButton.className = 'hero-visitor';
  visitorButton.setAttribute('aria-label', `Type ${command}`);
  visitorButton.title = command;
  const visitorPicture = picture(doc);
  visitorButton.append(visitorPicture);
  visitorButton.addEventListener('click', () => site.typeCommand(command));
  ledge.append(visitorButton);

  preload(SLEEPER, ['sleep'], ['right']);
  preload(VISITOR, ['walk', 'sit'], ['left', 'right']);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let held = false;
  const hold = (value: boolean) => () => {
    held = value;
  };
  visitorButton.addEventListener('pointerenter', hold(true));
  visitorButton.addEventListener('pointerleave', hold(false));
  visitorButton.addEventListener('focus', hold(true));
  visitorButton.addEventListener('blur', hold(false));

  const span = () =>
    Math.max(0, ledge.clientWidth - PICTURE_WIDTH - 2 * LEDGE_INSET);
  let visitor: Visitor = restingAt(span() * 0.78);
  let last: number | undefined;
  const tick = (now: number) => {
    const dt = Math.min(now - (last ?? now), 100);
    last = now;
    const still = held || reduced.matches;
    if (!still) {
      visitor = stepVisitor(visitor, dt, span(), Math.random);
    }
    const pose = still ? 'sit' : visitor.pose;
    show(sleeper, frameUrl(SLEEPER, 'sleep', 'right', frameAt(SLEEPER, 'sleep', now)));
    show(visitorPicture, frameUrl(VISITOR, pose, visitor.facing, frameAt(VISITOR, pose, now)));
    visitorButton.style.translate = `${Math.round(LEDGE_INSET + visitor.x)}px 0`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
