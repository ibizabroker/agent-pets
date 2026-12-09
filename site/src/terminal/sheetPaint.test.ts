import { describe, expect, test } from 'bun:test';
import type { SheetHandle } from '@agent-pets/core';
import { Window } from 'happy-dom';
import { paintSheet, type SheetPicture } from './sheetPaint';

const picture = (over: Partial<SheetPicture> = {}): SheetPicture => ({
  from: 'sheet',
  sheet: 'blob:sheet' as SheetHandle,
  x: 300,
  y: 168,
  width: 100,
  height: 84,
  mirror: false,
  ...over,
});

const SHEET = { width: 1200, height: 336 };

const div = () => new Window().document.createElement('div') as unknown as HTMLElement;

describe('paintSheet', () => {
  test('crops the frame out of the sheet at the size a starter frame is drawn', () => {
    const element = div();
    paintSheet(element, picture(), { width: 50, height: 42 }, SHEET);
    expect(element.style.backgroundImage).toBe('url("blob:sheet")');
    expect(element.style.backgroundSize).toBe('600px 168px');
    expect(element.style.backgroundPosition).toBe('-150px -84px');
    expect(element.style.transform).toBe('');
  });

  test('scales each axis on its own when the box is not the frame shape', () => {
    const element = div();
    paintSheet(element, picture(), { width: 200, height: 84 }, SHEET);
    expect(element.style.backgroundSize).toBe('2400px 336px');
    expect(element.style.backgroundPosition).toBe('-600px -168px');
  });

  test('flips a mirrored frame and clears the flip when the next one is not', () => {
    const element = div();
    paintSheet(element, picture({ mirror: true }), { width: 50, height: 42 }, SHEET);
    expect(element.style.transform).toBe('scaleX(-1)');
    paintSheet(element, picture(), { width: 50, height: 42 }, SHEET);
    expect(element.style.transform).toBe('');
  });
});
