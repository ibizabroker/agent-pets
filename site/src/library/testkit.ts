import { Window } from 'happy-dom';

export const setup = (url = 'https://example.test/agent-pets/library/') => {
  const window = new Window({ url });
  const document = window.document as unknown as Document;
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
  };
  const key = (target: EventTarget, name: string) =>
    target.dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
      }) as unknown as Event,
    );
  const click = (target: Element) =>
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true }) as unknown as Event);
  const slot = (name: string) => {
    const node = document.createElement('div');
    node.dataset.region = name;
    document.body.append(node);
    return node;
  };
  return { window, document, type, key, click, slot };
};
