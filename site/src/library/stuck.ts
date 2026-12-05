import { el } from './dom';

export const watchStuck = (target: HTMLElement): void => {
  const win = target.ownerDocument.defaultView!;
  if (typeof win.IntersectionObserver === 'undefined') {
    return;
  }
  const sentinel = el(target, 'div', 'library-sentinel');
  sentinel.setAttribute('aria-hidden', 'true');
  target.before(sentinel);
  new win.IntersectionObserver((entries) => {
    const latest = entries.at(-1)!;
    target.toggleAttribute(
      'data-stuck',
      !latest.isIntersecting && latest.boundingClientRect.top < 0,
    );
  }).observe(sentinel);
};
