import type { Reply } from '@agent-pets/core';
import { HARNESS_IDS, HARNESS_NAMES, type HarnessId } from '../shared/site';
import './harness.css';
import { logoBitmap, SUB_X, SUB_Y } from './logo';
import { LOGOS } from './logos';
import { CHROME_SPECS, type ChromeSpec, type Line, type Part, type Rich } from './specs';

export type ChromeRegions = {
  readonly transcript: HTMLElement;
  readonly prompt: HTMLElement;
  readonly strip: HTMLElement;
};

export type TranscriptEntry =
  | { readonly kind: 'command'; readonly text: string }
  | { readonly kind: 'reply'; readonly reply: Reply };

export type RenderMode = 'live' | 'replay';

export type HarnessChrome = {
  readonly mount: (screen: HTMLElement) => ChromeRegions;
  readonly renderEntry: (entry: TranscriptEntry, mode?: RenderMode) => HTMLElement;
};

const TOAST_MS = 4000;

const el = (doc: Document, className: string, text?: string): HTMLElement => {
  const element = doc.createElement('div');
  element.className = className;
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
};

const bodyEl = (doc: Document, lines: readonly string[]): HTMLElement => {
  const body = el(doc, 'hc-body', lines.join('\n'));
  body.toggleAttribute('data-list', lines.length > 1);
  return body;
};

const SVG_NS = 'http://www.w3.org/2000/svg';

const richEl = (doc: Document, rich: Rich, className: string): HTMLElement => {
  const element = el(doc, className);
  if (typeof rich === 'string') {
    element.textContent = rich;
    return element;
  }
  for (const span of rich) {
    const text = doc.createElement('span');
    text.textContent = span.text;
    text.classList.toggle(`hc-tone-${span.tone}`, span.tone !== undefined);
    text.classList.toggle('hc-bold', span.bold === true);
    element.append(text);
  }
  return element;
};

const lineEl = (doc: Document, line: Line, className = 'hc-line'): HTMLElement => {
  const row = el(doc, `${className} hc-tone-${line.tone ?? 'fg'}`);
  row.toggleAttribute('data-center', line.center === true);
  row.append(richEl(doc, line.left, 'hc-left'));
  if (line.right !== undefined) {
    row.append(richEl(doc, line.right, 'hc-right'));
  }
  return row;
};

const logoSvg = (doc: Document, part: Extract<Part, { part: 'logo' }>): SVGSVGElement => {
  const logo = LOGOS[part.logo];
  const { cols, rows, pixels } = logoBitmap(logo);
  const width = cols * SUB_X;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${rows * SUB_Y}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', logo.label);
  svg.style.setProperty('--cols', String(cols));
  svg.style.aspectRatio = `${cols} / ${rows * 2}`;
  for (let y = 0; y < rows * SUB_Y; y += 1) {
    for (let x = 0; x < width;) {
      const fill = pixels[y * width + x];
      let end = x + 1;
      while (end < width && pixels[y * width + end] === fill) {
        end += 1;
      }
      if (fill !== undefined) {
        const rect = doc.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', String(x));
        rect.setAttribute('y', String(y));
        rect.setAttribute('width', String(end - x));
        rect.setAttribute('height', '1');
        rect.style.fill = fill;
        svg.append(rect);
      }
      x = end;
    }
  }
  return svg;
};

const logoEl = (doc: Document, part: Extract<Part, { part: 'logo' }>): HTMLElement => {
  const lockup = el(doc, 'hc-logo');
  lockup.toggleAttribute('data-center', part.center === true);
  lockup.append(logoSvg(doc, part));
  if (part.beside !== undefined) {
    const text = el(doc, 'hc-logo-text');
    text.append(...part.beside.map((line) => lineEl(doc, line)));
    lockup.append(text);
  }
  return lockup;
};

const promptEl = (
  doc: Document,
  part: Extract<Part, { part: 'prompt' }>,
  input: HTMLElement,
): HTMLElement => {
  const box = el(doc, 'hc-prompt');
  input.dataset.placeholder = part.placeholder;
  if (part.top) {
    box.append(lineEl(doc, part.top, 'hc-prompt-top'));
  }
  const row = el(doc, 'hc-prompt-row');
  if (part.lead !== '') {
    row.append(el(doc, 'hc-prompt-lead', part.lead));
  }
  row.append(input);
  box.append(row);
  if (part.meta) {
    box.append(lineEl(doc, part.meta, 'hc-prompt-meta'));
  }
  return box;
};

const placed = (element: HTMLElement, part: Part): HTMLElement => {
  if ('homeOnly' in part && part.homeOnly) {
    element.dataset.homeOnly = '';
  }
  if ('bottom' in part && part.bottom) {
    element.dataset.bottom = '';
  }
  return element;
};

const createChrome = (harness: HarnessId, spec: ChromeSpec): HarnessChrome => {
  const { voice } = spec;
  let afterChat = false;
  let overlay: HTMLElement | undefined;
  let observer: MutationObserver | undefined;
  let promptRegion: HTMLElement | undefined;

  const closeOverlay = () => {
    const closing = overlay;
    overlay = undefined;
    if (closing === undefined) {
      return;
    }
    const hadFocus = closing.contains(closing.ownerDocument.activeElement);
    closing.remove();
    if (hadFocus) {
      promptRegion?.querySelector<HTMLElement>('input, textarea, [contenteditable]')?.focus();
    }
  };

  const openOverlay = (element: HTMLElement): HTMLElement => {
    closeOverlay();
    overlay = element;
    return element;
  };

  const toastEl = (doc: Document, reply: Reply): HTMLElement => {
    const toast = el(doc, 'hc-toast');
    toast.setAttribute('role', 'status');
    toast.append(
      el(doc, 'hc-toast-title', 'agent-pets'),
      bodyEl(doc, reply.lines),
    );
    setTimeout(() => {
      if (overlay === toast) {
        closeOverlay();
      }
    }, TOAST_MS);
    return openOverlay(toast);
  };

  const dialogEl = (doc: Document, reply: Reply): HTMLElement => {
    const dialog = el(doc, 'hc-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', '/pet');
    const button = (label: string, className: string) => {
      const control = doc.createElement('button');
      control.type = 'button';
      control.className = className;
      control.textContent = label;
      control.addEventListener('click', closeOverlay);
      return control;
    };
    const head = el(doc, 'hc-dialog-head');
    head.append(el(doc, 'hc-dialog-title', '/pet'), button('esc', 'hc-dialog-esc'));
    const foot = el(doc, 'hc-dialog-foot');
    foot.append(button('ok', 'hc-dialog-ok'));
    dialog.append(head, bodyEl(doc, reply.lines), foot);
    const onKey = (event: KeyboardEvent) => {
      if (!dialog.isConnected) {
        doc.removeEventListener('keydown', onKey);
      } else if (event.key === 'Escape') {
        doc.removeEventListener('keydown', onKey);
        closeOverlay();
      }
    };
    doc.addEventListener('keydown', onKey);
    return openOverlay(dialog);
  };

  const message = (
    doc: Document,
    role: string,
    lead: string,
    lines: readonly string[],
  ): HTMLElement => {
    const entry = el(doc, `hc-msg hc-${role}`);
    if (lead !== '') {
      entry.append(el(doc, 'hc-msg-lead', lead));
    }
    entry.append(bodyEl(doc, lines));
    return entry;
  };

  const hidden = (doc: Document): HTMLElement => {
    const silent = el(doc, 'hc-silent');
    silent.hidden = true;
    return silent;
  };

  const renderCommand = (doc: Document, text: string): HTMLElement => {
    afterChat = !text.startsWith('/');
    if (!afterChat && !voice.echoSlash) {
      return hidden(doc);
    }
    return message(doc, 'user', voice.userLead, [text]);
  };

  const renderReply = (doc: Document, reply: Reply, mode: RenderMode): HTMLElement => {
    if (afterChat) {
      const answer = message(doc, 'assistant', voice.assistantLead, reply.lines);
      if (voice.assistantMeta !== undefined) {
        answer.append(el(doc, 'hc-msg-meta', voice.assistantMeta));
      }
      return answer;
    }
    const style = reply.kind === 'toast' ? voice.toast : voice.log;
    switch (style) {
      case 'corner':
        return mode === 'live' ? toastEl(doc, reply) : hidden(doc);
      case 'dialog':
        return mode === 'live' ? dialogEl(doc, reply) : hidden(doc);
      case 'tree':
        return message(doc, 'tree', '⎿', reply.lines);
      case 'inline':
        return message(doc, 'note', '', reply.lines);
    }
  };

  return {
    mount: (screen) => {
      const doc = screen.ownerDocument;
      observer?.disconnect();
      closeOverlay();
      const root = el(doc, 'hc');
      root.dataset.harness = harness;
      if (spec.fullScreen) {
        root.dataset.fullScreen = '';
      }
      const transcript = el(doc, 'hc-transcript');
      transcript.setAttribute('role', 'log');
      transcript.setAttribute('aria-label', `${HARNESS_NAMES[harness]} transcript`);
      const prompt = el(doc, 'hc-input');
      const strip = el(doc, 'hc-strip');
      promptRegion = prompt;
      let into = spec.fullScreen ? root : transcript;
      for (const part of spec.parts) {
        switch (part.part) {
          case 'transcript':
            root.append(transcript);
            into = root;
            break;
          case 'strip':
            into.append(strip);
            break;
          case 'prompt':
            into.append(promptEl(doc, part, prompt));
            break;
          case 'line':
            into.append(placed(lineEl(doc, part), part));
            break;
          case 'logo':
            into.append(placed(logoEl(doc, part), part));
            break;
        }
      }
      const follow = () => {
        root.toggleAttribute('data-session', transcript.querySelector('.hc-msg') !== null);
        transcript.scrollTop = transcript.scrollHeight;
      };
      observer = new (doc.defaultView ?? window).MutationObserver(follow);
      observer.observe(transcript, { childList: true });
      screen.replaceChildren(root);
      return { transcript, prompt, strip };
    },
    renderEntry: (entry, mode = 'live') => {
      const doc = promptRegion?.ownerDocument ?? document;
      return entry.kind === 'command'
        ? renderCommand(doc, entry.text)
        : renderReply(doc, entry.reply, mode);
    },
  };
};

const CHROMES = Object.fromEntries(
  HARNESS_IDS.map((id) => [id, createChrome(id, CHROME_SPECS[id])]),
) as Record<HarnessId, HarnessChrome>;

export const chromeFor = (harness: HarnessId): HarnessChrome => CHROMES[harness];
