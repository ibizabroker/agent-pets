import { el } from './dom';

export type NoticeAction = { readonly label: string; readonly run: () => void };

export const notice = (
  doc: Document,
  { title, body, actions }: { title: string; body: string; actions: readonly NoticeAction[] },
): HTMLElement => {
  const box = el(doc, 'div', 'lib-notice');
  const row = el(doc, 'div', 'lib-notice-actions');
  for (const { label, run } of actions) {
    const button = el(doc, 'button', 'text-button', label);
    button.type = 'button';
    button.addEventListener('click', run);
    row.append(button);
  }
  box.append(el(doc, 'h3', undefined, title), el(doc, 'p', undefined, body), row);
  return box;
};
