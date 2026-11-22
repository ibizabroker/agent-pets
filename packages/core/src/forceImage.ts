export const FORCE_IMAGE_ENV = 'CLAUDE_CODE_FORCE_TERMINAL_IMAGES';

const KITTY_GRAPHICS_TERM_PROGRAMS: ReadonlySet<string> = new Set([
  'rex',
  'ghostty',
  'kitty',
  'WezTerm',
  'iTerm.app',
]);

export const supportsImages = (termProgram: string | undefined): boolean =>
  termProgram !== undefined && KITTY_GRAPHICS_TERM_PROGRAMS.has(termProgram);

export type SettingsEdit = { ok: true; text: string | null } | { ok: false };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const editForceImage = (source: string | null, on: boolean): SettingsEdit => {
  let settings: Record<string, unknown> = {};
  if (source !== null && source.trim() !== '') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(source);
    } catch {
      return { ok: false };
    }
    if (!isObject(parsed)) {
      return { ok: false };
    }
    settings = parsed;
  }
  const env = settings.env;
  if (env !== undefined && !isObject(env)) {
    return { ok: false };
  }

  if (on) {
    if (env?.[FORCE_IMAGE_ENV] === '1') {
      return { ok: true, text: null };
    }
    settings = { ...settings, env: { ...env, [FORCE_IMAGE_ENV]: '1' } };
  } else {
    if (env === undefined || !(FORCE_IMAGE_ENV in env)) {
      return { ok: true, text: null };
    }
    const { [FORCE_IMAGE_ENV]: _removed, ...rest } = env;
    const { env: _env, ...others } = settings;
    settings = Object.keys(rest).length === 0 ? others : { ...others, env: rest };
  }
  const indent = source?.match(/^[ \t]+(?=")/m)?.[0] ?? '  ';
  return { ok: true, text: `${JSON.stringify(settings, null, indent)}\n` };
};
