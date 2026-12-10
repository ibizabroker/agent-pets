import { LIBRARY_TIMEOUT_MS, MAX_PACK_BYTES, type LibraryHost } from '@agent-pets/core';

export type HostEngine = {
  readonly fs: {
    read(path: string, options: { as: 'bytes' }): Promise<{ base64: string }>;
    list(path: string): Promise<readonly { name: string }[]>;
    stat(path: string): Promise<{ mtimeMs: number }>;
  };
  readonly process: {
    run(
      argv: readonly string[],
      init?: { stdin?: string; timeoutMs?: number },
    ): Promise<{ exitCode: number; stdout: string; isStdoutTruncated: boolean }>;
  };
};

const DOWNLOAD = `t=$(mktemp) || exit 1; trap 'rm -f "$t"' EXIT; trap 'exit 1' HUP INT TERM; curl -fsSL --max-time ${LIBRARY_TIMEOUT_MS / 1000} --max-filesize ${MAX_PACK_BYTES} -o "$t" "$1" && base64 < "$t"`;
const WRITE = 'mkdir -p "$(dirname "$1")" && base64 -d > "$1"';
const RENAME = `if command -v perl >/dev/null 2>&1; then exec perl -e 'rename($ARGV[0], $ARGV[1]) or exit 1' "$1" "$2"; fi; exec mv -T -- "$1" "$2"`;
const PROCESS_TIMEOUT_MS = LIBRARY_TIMEOUT_MS + 5000;

export const bytesOf = (base64: string): Uint8Array =>
  (Uint8Array as unknown as { fromBase64(s: string): Uint8Array }).fromBase64(base64);
export const base64Of = (bytes: Uint8Array): string =>
  (bytes as unknown as { toBase64(): string }).toBase64();

const isMissing = (err: unknown) => /ENOENT$/.test(String((err as Error)?.message));

export function libraryHost($: HostEngine): LibraryHost {
  const run = async (argv: readonly string[], stdin?: string): Promise<string> => {
    const result = await $.process.run(argv, {
      timeoutMs: PROCESS_TIMEOUT_MS,
      ...(stdin === undefined ? {} : { stdin }),
    });
    if (result.exitCode !== 0 || result.isStdoutTruncated) {
      throw new Error(`${argv[0]} failed with exit code ${result.exitCode}`);
    }
    return result.stdout;
  };

  return {
    get: async (url) => {
      const bytes = bytesOf(await run(['sh', '-c', DOWNLOAD, 'sh', url]));
      if (bytes.byteLength > MAX_PACK_BYTES) {
        throw new Error(`${url} is over ${MAX_PACK_BYTES} bytes`);
      }
      return bytes;
    },
    read: async (path) => bytesOf((await $.fs.read(path, { as: 'bytes' })).base64),
    write: async (path, bytes) => {
      await run(['sh', '-c', WRITE, 'sh', path], base64Of(bytes));
    },
    list: (dir) =>
      $.fs.list(dir).then(
        (entries) => entries.map((entry) => entry.name),
        (err) => {
          if (isMissing(err)) {
            return [];
          }
          throw err;
        },
      ),
    mtimeMs: (path) =>
      $.fs.stat(path).then(
        (stat) => stat.mtimeMs,
        () => null,
      ),
    rename: async (from, to) => {
      await run(['sh', '-c', RENAME, 'sh', from, to]);
    },
    remove: async (path) => {
      await run(['rm', '-rf', path]);
    },
    sha256: async (bytes) =>
      [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join(''),
    now: Date.now,
  };
}
