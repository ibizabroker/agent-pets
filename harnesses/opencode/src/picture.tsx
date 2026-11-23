import {
  isSingle,
  STRIP_ROWS,
  type ArtManifest,
  type PetRuntime,
  type Rgb,
  type Placed,
} from '@agent-pets/core';
import { useTerminalDimensions } from '@opentui/solid';
import { createComputed, createMemo, Index, type Accessor } from 'solid-js';
import { rowsOf, type ImageBank } from './images';

export const PictureStrip = (props: {
  runtime: PetRuntime;
  art: ArtManifest;
  frame: Accessor<number>;
  images: ImageBank;
  background: Accessor<Rgb | null>;
}) => {
  const dims = useTerminalDimensions();
  createComputed(() => props.runtime.resize(dims().width));
  const groups = createMemo(() => {
    props.frame();
    return props.runtime.plan(props.art).groups;
  });
  return (
    <box
      height={groups().length === 0 ? 0 : STRIP_ROWS}
      width="100%"
      flexShrink={0}
    >
      <Index each={groups()}>
        {(group) => {
          const image = createMemo(() =>
            props.images.of(group(), props.background()),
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
  );
};
