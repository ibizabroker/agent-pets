export const HARNESS_IDS = ['claude-code', 'opencode', 'pi', 'oh-my-pi', 'kilo'] as const;
export type HarnessId = (typeof HARNESS_IDS)[number];

export const HARNESS_NAMES: Readonly<Record<HarnessId, string>> = {
  'claude-code': 'Claude Code',
  opencode: 'OpenCode',
  pi: 'Pi',
  'oh-my-pi': 'oh-my-pi',
  kilo: 'Kilo',
};

export const DRAW_MODES = ['pictures', 'blocks'] as const;
export type DrawMode = (typeof DRAW_MODES)[number];

export type SiteState = { readonly harness: HarnessId; readonly drawMode: DrawMode };

export const INITIAL_STATE: SiteState = { harness: 'claude-code', drawMode: 'pictures' };

export type SiteEvent =
  | { readonly type: 'state'; readonly state: SiteState; readonly previous: SiteState }
  | { readonly type: 'type-command'; readonly command: string };

export type Site = {
  readonly state: () => SiteState;
  readonly update: (patch: Partial<SiteState>) => void;
  readonly typeCommand: (command: string) => void;
  readonly subscribe: (listener: (event: SiteEvent) => void) => () => void;
};

export const createSite = (initial: SiteState = INITIAL_STATE): Site => {
  let state = initial;
  const listeners = new Set<(event: SiteEvent) => void>();
  const emit = (event: SiteEvent) => {
    for (const listener of [...listeners]) {
      listener(event);
    }
  };
  return {
    state: () => state,
    update: (patch) => {
      const next = { ...state, ...patch };
      if (next.harness === state.harness && next.drawMode === state.drawMode) {
        return;
      }
      const previous = state;
      state = next;
      emit({ type: 'state', state, previous });
    },
    typeCommand: (command) => emit({ type: 'type-command', command }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
