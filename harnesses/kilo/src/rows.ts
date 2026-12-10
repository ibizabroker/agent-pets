import { subcommandsOf, type Subcommand } from '@agent-pets/core';
import { SURFACE } from './surface';

export const menuRows = (): {
  title: string;
  value: Subcommand;
  description: string;
}[] =>
  subcommandsOf(SURFACE).map((sub) => ({
    title: sub.args === '' ? sub.name : `${sub.name} ${sub.args}`,
    value: sub,
    description: sub.about,
  }));
