import {
  isSingle,
  STRIP_ROWS,
  type ArtManifest,
  type PetRuntime,
  type Rgb,
  type Placed,
} from '@agent-pets/core';
import type { BoxRenderable } from '@opentui/core';
import { Portal, useTerminalDimensions } from '@opentui/solid';
import { createComputed, createMemo, Index, type Accessor } from 'solid-js';
import { rowsOf, type ImageBank } from './images';

const OPENCODE_DIALOG_Z = 3000;

const aboveDialogBackdrop = (layer: {}) => {
  const box = layer as BoxRenderable;
  box.position = 'absolute';
  box.left = 0;
  box.top = 0;
  box.zIndex = OPENCODE_DIALOG_Z + 1;
};

export const PictureStrip = (props: {
  runtime: PetRuntime;
  art: ArtManifest;
  frame: Accessor<number>;
  images: ImageBank;
  background: Accessor<Rgb | null>;
  dimmed: Accessor<boolean>;
}) => {
  const dims = useTerminalDimensions();
  createComputed(() => props.runtime.resize(dims().width));
  const groups = createMemo(() => {
    props.frame();
    return props.runtime.plan(props.art).groups;
  });
  let strip: BoxRenderable | undefined;
  const origin = createMemo(() => {
    props.frame();
    return { x: strip?.x ?? 0, y: strip?.y ?? dims().height - STRIP_ROWS };
  });
  return (
    <box
      ref={(box) => (strip = box)}
      height={groups().length === 0 ? 0 : STRIP_ROWS}
      width="100%"
      flexShrink={0}
    >
      <Portal ref={aboveDialogBackdrop}>
        <box
          position="absolute"
          left={origin().x}
          top={origin().y}
          width={0}
          height={0}
        >
          <Index each={groups()}>
            {(group) => {
              const image = createMemo(() =>
                props.images.of(group(), props.background(), props.dimmed()),
              );
              const rows = () => rowsOf(group());
              const top = () =>
                isSingle(group()) ? (group().items[0] as Placed).top : 0;
              return (
                <box
                  position="absolute"
                  left={group().column}
                  top={top()}
                  width={group().columns}
                  height={rows()}
                >
                  <image
                    source={image()}
                    width={group().columns}
                    height={rows()}
                    protocol="kitty"
                  />
                </box>
              );
            }}
          </Index>
        </box>
      </Portal>
    </box>
  );
};
