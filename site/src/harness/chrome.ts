import type { Reply } from '@agent-pets/core';
import { HARNESS_IDS, HARNESS_NAMES, type HarnessId } from '../shared/site';
import './harness.css';
import { CHROME_SPECS, type ChromeSpec, type Line, type Part } from './specs';
import { wordmarkPixels } from './wordmark';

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

const lineEl = (doc: Document, line: Line, className = 'hc-line'): HTMLElement => {
  const row = el(doc, `${className} hc-tone-${line.tone ?? 'fg'}`);
  row.append(el(doc, 'hc-left', line.left));
  if (line.right !== undefined) {
    row.append(el(doc, 'hc-right', line.right));
  }
  return row;
};

const wordmarkEl = (doc: Document, part: Extract<Part, { part: 'wordmark' }>): HTMLElement => {
  const mark = el(doc, 'hc-wordmark');
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', part.label);
  for (const word of part.words) {
    const rows = wordmarkPixels(word.text);
    const grid = el(doc, `hc-word hc-tone-${word.tone}`);
    grid.style.setProperty('--cols', String(rows[0]?.length ?? 0));
    for (const pixel of rows.join('')) {
      grid.append(el(doc, pixel === '#' ? 'hc-px hc-on' : 'hc-px'));
    }
    mark.append(grid);
  }
  return mark;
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
  if (part.bottom) {
    box.append(lineEl(doc, part.bottom, 'hc-prompt-bottom'));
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
      el(doc, 'hc-body', reply.lines.join('\n')),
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
    dialog.append(head, el(doc, 'hc-body', reply.lines.join('\n')), foot);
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

  const message = (doc: Document, role: string, lead: string, text: string): HTMLElement => {
    const entry = el(doc, `hc-msg hc-${role}`);
    if (lead !== '') {
      entry.append(el(doc, 'hc-msg-lead', lead));
    }
    entry.append(el(doc, 'hc-body', text));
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
    return message(doc, 'user', voice.userLead, text);
  };

  const renderReply = (doc: Document, reply: Reply, mode: RenderMode): HTMLElement => {
    const text = reply.lines.join('\n');
    if (afterChat) {
      const answer = message(doc, 'assistant', voice.assistantLead, text);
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
        return message(doc, 'tree', '⎿', text);
      case 'inline':
        return message(doc, 'note', '', text);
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
          case 'box': {
            const box = el(doc, 'hc-box');
            box.append(...part.lines.map((line) => lineEl(doc, line)));
            into.append(box);
            break;
          }
          case 'wordmark':
            into.append(placed(wordmarkEl(doc, part), part));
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
