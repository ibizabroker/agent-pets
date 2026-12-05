import { showingAt, type Showing } from '../gallery/cycle';
import { paintBlocks } from '../shared/paint-blocks';
import type { CellSize } from '../terminal/layout';
import type { Adopt } from './adopt';
import type { PoseBlocks } from './blocks';
import { kindName, type LibraryPet } from './catalog';
import { blockFrameIndex, sheetCrop, SHEET_FRAME } from './frames';

export type CardArt = { readonly sheetUrl: string; readonly blocks: PoseBlocks };
export type Loader = (pet: LibraryPet) => Promise<CardArt>;
export type CardEnv = { readonly load: Loader; readonly adopt: Adopt; readonly size: CellSize };

const COPIED_MS = 2400;

export type Card = {
  readonly element: HTMLLIElement;
  readonly ready: boolean;
  load(): Promise<void>;
  draw(elapsedMs: number): void;
  still(): void;
};

const STILL: Showing = { pose: 'sit', frame: 0 };

const span = (doc: Document, className: string, text = ''): HTMLSpanElement => {
  const node = doc.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
};

export const createCard = (
  doc: Document,
  pet: LibraryPet,
  { load, adopt, size }: CardEnv,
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
  name.textContent = pet.name;
  const kind = doc.createElement('p');
  kind.className = 'lib-kind';
  kind.textContent = kindName(pet.kind);
  const label = doc.createElement('div');
  label.className = 'lib-label';
  label.append(name, kind);

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'lib-adopt';
  button.textContent = 'Adopt';
  button.setAttribute('aria-label', `Adopt ${pet.name} the ${kindName(pet.kind).toLowerCase()}`);
  let reset: ReturnType<typeof setTimeout> | undefined;
  button.addEventListener('click', () => {
    void adopt(pet).then((copied) => {
      if (copied) {
        button.textContent = 'Copied';
        clearTimeout(reset);
        reset = setTimeout(() => (button.textContent = 'Adopt'), COPIED_MS);
      }
    });
  });

  const caption = doc.createElement('div');
  caption.className = 'lib-caption';
  caption.append(label, button);

  const element = doc.createElement('li');
  element.className = 'lib-card';
  element.append(stage, caption);

  let art: CardArt | null = null;
  let loading: Promise<void> | null = null;
  let shown = '';

  const show = ({ pose, frame }: Showing) => {
    if (art === null) {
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
    const poseBlocks = art.blocks[pose];
    const index = blockFrameIndex(frame, pet.poses[pose].count, poseBlocks.length);
    paintBlocks(blocks, poseBlocks[index]!, size);
  };

  return {
    element,
    get ready() {
      return art !== null;
    },
    load: () => {
      loading ??= load(pet).then(
        (loaded) => {
          art = loaded;
          sheet.style.backgroundImage = `url("${loaded.sheetUrl}")`;
          sheet.hidden = false;
          thumb.hidden = true;
        },
        () => undefined,
      );
      return loading;
    },
    draw: (elapsedMs) => show(showingAt(pet, elapsedMs)),
    still: () => show(STILL),
  };
};
