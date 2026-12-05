import { showingAt, type Showing } from '../gallery/cycle';
import { paintBlocks } from '../shared/paint-blocks';
import { POSE_WORDS } from '../shared/pose-words';
import type { CellSize } from '../terminal/layout';
import type { Adopt } from './adopt';
import type { PoseBlocks } from './blocks';
import { kindName, type LibraryPet } from './catalog';
import { blockFrameIndex, sheetCrop, SHEET_FRAME } from './frames';

export type CardArt = {
  readonly blocks: Promise<PoseBlocks>;
  readonly sheetUrl: Promise<string>;
};
export type Loader = (pet: LibraryPet, signal: AbortSignal) => CardArt;
export type CardEnv = {
  readonly load: Loader;
  readonly adopt: Adopt;
  readonly open: (pet: LibraryPet) => void;
  readonly size: CellSize;
  readonly elapsed: () => number;
};

const COPIED_MS = 2400;

export type Card = {
  readonly element: HTMLLIElement;
  readonly ready: boolean;
  load(signal: AbortSignal): Promise<void>;
  draw(elapsedMs: number): void;
  dispose(): void;
};

const span = (doc: Document, className: string, text = ''): HTMLSpanElement => {
  const node = doc.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
};

export const createCard = (
  doc: Document,
  pet: LibraryPet,
  { load, adopt, open, size, elapsed }: CardEnv,
): Card => {
  const thumb = doc.createElement('img');
  thumb.className = 'lib-thumb';
  thumb.src = pet.files.thumb;
  thumb.loading = 'lazy';
  thumb.width = SHEET_FRAME.width;
  thumb.height = SHEET_FRAME.height;
  thumb.alt = '';
  const sheet = span(doc, 'lib-sheet');
  sheet.hidden = true;
  const picture = span(doc, 'pet-picture');
  picture.append(thumb, sheet);
  const blocks = span(doc, 'pet-blocks lib-blocks');

  const stage = span(doc, 'pet-stage');
  stage.setAttribute('aria-hidden', 'true');
  const pictureFigure = span(doc, 'pet-figure');
  pictureFigure.append(picture, span(doc, 'pet-caption', 'picture'));
  const blocksFigure = span(doc, 'pet-figure');
  blocksFigure.append(blocks, span(doc, 'pet-caption', 'blocks'));
  stage.append(pictureFigure, blocksFigure);

  const name = doc.createElement('p');
  name.className = 'lib-name';
  name.title = pet.name;
  const link = doc.createElement('a');
  link.href = `?pet=${encodeURIComponent(pet.id)}`;
  link.textContent = pet.name;
  link.addEventListener('click', (event) => {
    if (event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
      event.preventDefault();
      open(pet);
    }
  });
  name.append(link);
  const poseWord = span(doc, 'lib-pose');
  poseWord.setAttribute('aria-hidden', 'true');
  const label = doc.createElement('div');
  label.className = 'lib-label';
  label.append(name, poseWord);
  const kind = doc.createElement('p');
  kind.className = 'lib-kind';
  kind.textContent = kindName(pet.kind);

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'lib-adopt';
  button.textContent = 'Adopt';
  button.setAttribute('aria-label', `Adopt ${pet.name} the ${kindName(pet.kind).toLowerCase()}`);
  let reset: ReturnType<typeof setTimeout> | undefined;
  button.addEventListener('click', () => {
    void adopt(pet, button).then((copied) => {
      if (copied) {
        button.textContent = 'Copied';
        clearTimeout(reset);
        reset = setTimeout(() => (button.textContent = 'Adopt'), COPIED_MS);
      }
    });
  });

  const caption = doc.createElement('div');
  caption.className = 'lib-caption';
  caption.append(kind, button);

  const element = doc.createElement('li');
  element.className = 'lib-card';
  element.append(stage, label, caption);

  let poseBlocks: PoseBlocks | null = null;
  let sheetUrl: string | null = null;
  let loading: Promise<void> | null = null;
  let disposed = false;
  let shown = '';

  const show = ({ pose, frame }: Showing) => {
    if (poseBlocks === null) {
      return;
    }
    const key = `${pose}-${frame}`;
    if (key === shown) {
      return;
    }
    shown = key;
    const crop = sheetCrop(pet.poses, pose, frame);
    sheet.style.backgroundSize = crop.size;
    sheet.style.backgroundPosition = crop.position;
    const frames = poseBlocks[pose];
    const index = blockFrameIndex(frame, pet.poses[pose].count, frames.length);
    paintBlocks(blocks, frames[index]!, size);
    poseWord.textContent = POSE_WORDS[pose];
  };

  const release = () => {
    if (sheetUrl !== null) {
      URL.revokeObjectURL(sheetUrl);
    }
  };

  const fetchArt = async (signal: AbortSignal) => {
    const art = load(pet, signal);
    await Promise.allSettled([
      art.blocks.then((loaded) => {
        if (!disposed) {
          poseBlocks = loaded;
          show(showingAt(pet, elapsed()));
        }
      }),
      art.sheetUrl.then((url) => {
        sheetUrl = url;
        if (disposed) {
          release();
          return;
        }
        sheet.style.backgroundImage = `url("${url}")`;
        sheet.hidden = false;
        thumb.hidden = true;
      }),
    ]);
  };

  return {
    element,
    get ready() {
      return poseBlocks !== null;
    },
    load: (signal) => (loading ??= fetchArt(signal)),
    draw: (elapsedMs) => show(showingAt(pet, elapsedMs)),
    dispose: () => {
      disposed = true;
      release();
    },
  };
};
