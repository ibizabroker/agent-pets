import { describe, expect, test } from 'bun:test';
import { editForceImage, supportsImages } from './forceImage';

const text = (edit: ReturnType<typeof editForceImage>) => {
  if (!edit.ok || edit.text === null) {
    throw new Error('expected text');
  }
  return edit.text;
};

describe('editForceImage', () => {
  test('on creates settings when the file is missing', () => {
    expect(JSON.parse(text(editForceImage(null, true)))).toEqual({
      env: { CLAUDE_CODE_FORCE_TERMINAL_IMAGES: '1' },
    });
  });

  test('on keeps every other key and the indent', () => {
    const src =
      '{\n    "model": "opus",\n    "env": {\n        "A": "b"\n    },\n    "hooks": {"x": [1, 2]}\n}\n';
    const out = text(editForceImage(src, true));
    expect(JSON.parse(out)).toEqual({
      model: 'opus',
      env: { A: 'b', CLAUDE_CODE_FORCE_TERMINAL_IMAGES: '1' },
      hooks: { x: [1, 2] },
    });
    expect(out.startsWith('{\n    "model"')).toBe(true);
  });

  test('on twice and off twice change nothing the second time', () => {
    const once = text(editForceImage('{"a":1}', true));
    expect(editForceImage(once, true)).toEqual({ ok: true, text: null });
    const off = text(editForceImage(once, false));
    expect(JSON.parse(off)).toEqual({ a: 1 });
    expect(editForceImage(off, false)).toEqual({ ok: true, text: null });
    expect(editForceImage(null, false)).toEqual({ ok: true, text: null });
  });

  test('off keeps env when other variables remain', () => {
    const src = '{"env":{"A":"b","CLAUDE_CODE_FORCE_TERMINAL_IMAGES":"1"}}';
    expect(JSON.parse(text(editForceImage(src, false)))).toEqual({ env: { A: 'b' } });
  });

  test('unparseable or oddly shaped settings are refused', () => {
    expect(editForceImage('{ nope', true)).toEqual({ ok: false });
    expect(editForceImage('[]', true)).toEqual({ ok: false });
    expect(editForceImage('{"env": 3}', false)).toEqual({ ok: false });
  });
});

describe('supportsImages', () => {
  test('known kitty-graphics terminals only', () => {
    for (const t of ['rex', 'ghostty', 'kitty', 'WezTerm', 'iTerm.app']) {
      expect(supportsImages(t)).toBe(true);
    }
    for (const t of ['Apple_Terminal', 'vscode', '', undefined]) {
      expect(supportsImages(t)).toBe(false);
    }
  });
});
