import type { LibraryPet } from './catalog';

const TOAST_MS = 4000;

export type Adopt = (pet: LibraryPet, opener: HTMLElement) => Promise<boolean>;

export const adoptCommand = (pet: LibraryPet): string => `/pet adopt ${pet.id}`;

const copy = async (win: Window, text: string): Promise<boolean> => {
  try {
    await win.navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export const createAdopt = (doc: Document): Adopt => {
  const win = doc.defaultView!;
  const toast = doc.createElement('div');
  toast.className = 'lib-toast';
  toast.setAttribute('role', 'status');
  toast.dataset.open = 'false';
  doc.body.append(toast);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let opener: HTMLElement | null = null;

  const say = (message: string, ...extra: HTMLElement[]) => {
    clearTimeout(timer);
    const text = doc.createElement('p');
    text.textContent = message;
    toast.replaceChildren(text, ...extra);
    toast.dataset.open = 'true';
  };

  const dismiss = () => {
    const focused = toast.contains(doc.activeElement);
    toast.dataset.open = 'false';
    toast.replaceChildren();
    if (focused && opener?.isConnected) {
      opener.focus();
    }
  };

  toast.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toast.dataset.open === 'true') {
      dismiss();
    }
  });

  const offerCommand = (pet: LibraryPet) => {
    const field = doc.createElement('input');
    field.className = 'lib-fallback';
    field.readOnly = true;
    field.value = adoptCommand(pet);
    field.setAttribute('aria-label', `Command to adopt ${pet.name}`);
    const close = doc.createElement('button');
    close.type = 'button';
    close.className = 'lib-toast-close';
    close.textContent = 'Dismiss';
    close.addEventListener('click', dismiss);
    say(
      'Your browser blocked the copy. Copy this command and paste it into your agent.',
      field,
      close,
    );
    field.focus();
    field.select();
  };

  return async (pet, from) => {
    opener = from;
    const copied = await copy(win, adoptCommand(pet));
    if (copied) {
      say('Copied. Paste it into your agent.');
      timer = setTimeout(dismiss, TOAST_MS);
    } else {
      offerCommand(pet);
    }
    return copied;
  };
};
