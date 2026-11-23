import solidTransform from '@opentui/solid/bun-plugin';

const EXTERNAL = ['@opencode/plugin', '@opencode/plugin/*', 'solid-js', 'solid-js/*', '@opentui/*'];

const result = await Bun.build({
  entrypoints: [`${import.meta.dir}/src/tui.tsx`],
  outdir: import.meta.dir,
  naming: 'tui.js',
  target: 'bun',
  format: 'esm',
  external: EXTERNAL,
  plugins: [solidTransform],
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}
