import {
  stripCells,
  type ArtManifest,
  type PetRuntime,
} from '@agent-pets/core';
import { useTerminalDimensions } from '@opentui/solid';
import { createComputed, createMemo, Index, type Accessor } from 'solid-js';
import { runsOf } from './runs';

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
            <Index each={runsOf(row())}>
              {(run) => (
                <span style={{ fg: run().fg, bg: run().bg }}>{run().text}</span>
              )}
            </Index>
          </text>
        )}
      </Index>
    </box>
  );
};
