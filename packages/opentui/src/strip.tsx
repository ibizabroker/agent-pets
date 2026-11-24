import {
  stripCells,
  type ArtManifest,
  type PetRuntime,
} from '@agent-pets/core';
import { useTerminalDimensions } from '@opentui/solid';
import { createComputed, createMemo, Index, type Accessor } from 'solid-js';
import { spansOf } from './spans';

export const Strip = (props: {
  runtime: PetRuntime;
  art: ArtManifest;
  frame: Accessor<number>;
}) => {
  const dims = useTerminalDimensions();
  createComputed(() => props.runtime.resize(dims().width));
  const rows = createMemo(() => {
    props.frame();
    const drawing = props.runtime.plan(props.art);
    return drawing.groups.length === 0
      ? []
      : stripCells(props.art, drawing, dims().width);
  });
  return (
    <box
      height={rows().length}
      width="100%"
      flexDirection="column"
      flexShrink={0}
    >
      <Index each={rows()}>
        {(row) => (
          <text>
            <Index each={spansOf(row())}>
              {(span) => (
                <span style={{ fg: span().fg, bg: span().bg }}>
                  {span().text}
                </span>
              )}
            </Index>
          </text>
        )}
      </Index>
    </box>
  );
};
