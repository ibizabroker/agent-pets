import { describe, expect, mock, test } from 'bun:test';
import type { TuiPluginApi } from '@kilocode/plugin/tui';
import { rootStep } from './flow';

const call = (type: (props: unknown) => unknown, props: unknown) => type(props);
mock.module('react/jsx-dev-runtime', () => ({
  jsxDEV: call,
  jsx: call,
  jsxs: call,
}));
mock.module('react/jsx-runtime', () => ({ jsx: call, jsxs: call }));
const { openPetMenu } = await import('./menu');

const STARTERS = ['cat', 'duck', 'crab', 'dog'];

type Shown = {
  readonly kind: 'select' | 'prompt';
  readonly props: Record<string, any>;
};
type Entry = {
  readonly element: unknown;
  readonly onClose: (() => void) | undefined;
};

const fakeKilo = () => {
  let stack: Entry[] = [];
  const shown: Shown[] = [];
  const record = (kind: Shown['kind']) => (props: Record<string, any>) => {
    shown.push({ kind, props });
    return { kind, props };
  };
  const toasts: string[] = [];
  const ui = {
    DialogSelect: record('select'),
    DialogPrompt: record('prompt'),
    toast: ({ message }: { message: string }) => void toasts.push(message),
    dialog: {
      replace: (render: () => unknown, onClose?: () => void) => {
        for (const entry of stack) {
          entry.onClose?.();
        }
        stack = [{ element: render(), onClose }];
      },
      clear: () => {
        for (const entry of stack) {
          entry.onClose?.();
        }
        stack = [];
      },
    },
  } as unknown as TuiPluginApi['ui'];
  return {
    ui,
    shown,
    toasts,
    open: () => stack.length > 0,
    escape: () => {
      stack.at(-1)?.onClose?.();
      stack.pop();
    },
  };
};

const start = (ids: () => readonly string[] = () => []) => {
  const kilo = fakeKilo();
  const sent: string[] = [];
  openPetMenu(
    kilo.ui,
    (verb) => (verb === 'add' ? STARTERS : verb === 'adopt' ? ids() : []),
    (input) => void sent.push(input),
  );
  const screen = (index: number) => {
    const found = kilo.shown[index];
    if (found === undefined) {
      throw new Error(`no screen ${index}`);
    }
    return found;
  };
  const pickRow = (index: number, value: string) => {
    const props = screen(index).props;
    const option = props.options.find(
      (o: { value: string }) => o.value === value,
    );
    props.onSelect(option);
  };
  return { kilo, sent, screen, pickRow };
};

const later = (ms: number) => new Promise((done) => setTimeout(done, ms));

describe('kilo /pet menu in the dialog', () => {
  test('shows the root rows flow lists, adopt and unadopt included', () => {
    const { screen } = start();
    const root = screen(0);
    expect(root.kind).toBe('select');
    expect(root.props.title).toBe('/pet');
    const expected = rootStep(STARTERS).options.map((row) => ({
      title: row.title,
      value: row.value.name,
      description: row.description,
    }));
    expect(root.props.options).toEqual(expected);
    const values = root.props.options.map((o: { value: string }) => o.value);
    expect(values).toContain('adopt');
    expect(values).toContain('unadopt');
  });

  test('picking a row opens its list and the last pick sends the words', () => {
    const { screen, pickRow, sent } = start(() => ['cat-2', 'owl']);
    pickRow(0, 'adopt');
    expect(
      screen(1).props.options.map((o: { value: string }) => o.value),
    ).toEqual(['cat-2', 'owl']);
    pickRow(1, 'owl');
    expect(sent).toEqual(['adopt owl']);
  });

  test('asks for the id in a prompt when no ids are known and sends what is typed', async () => {
    const { screen, pickRow, sent } = start();
    pickRow(0, 'unadopt');
    await later(0);
    expect(screen(1).kind).toBe('prompt');
    screen(1).props.onConfirm(' owl ');
    await later(0);
    expect(sent).toEqual(['unadopt owl']);
  });

  test('closes the dialog when the prompt is cancelled', async () => {
    const { kilo, screen, pickRow } = start();
    pickRow(0, 'unadopt');
    await later(0);
    screen(1).props.onCancel();
    expect(kilo.open()).toBe(false);
  });

  test('Escape during the adopt wait opens nothing once the ids arrive', async () => {
    let polls = 0;
    const { kilo, pickRow } = start(() => (polls++ >= 2 ? ['cat-2'] : []));
    pickRow(0, 'adopt');
    expect(kilo.toasts).toEqual(['Loading the pet library...']);
    kilo.escape();
    await later(700);
    expect(kilo.shown).toHaveLength(1);
    expect(kilo.open()).toBe(false);
  });

  test('without Escape the id list opens after the wait', async () => {
    let polls = 0;
    const { kilo, screen, pickRow } = start(() =>
      polls++ >= 2 ? ['cat-2'] : [],
    );
    pickRow(0, 'adopt');
    await later(700);
    expect(kilo.shown).toHaveLength(2);
    expect(screen(1).props.options).toEqual([
      { title: 'cat-2', value: 'cat-2' },
    ]);
    expect(kilo.open()).toBe(true);
  });
});
