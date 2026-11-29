const EXTERNAL = ['@earendil-works/pi-coding-agent', '@earendil-works/pi-tui'];

const result = await Bun.build({
  entrypoints: [`${import.meta.dir}/src/index.ts`],
  outdir: `${import.meta.dir}/agent-pets`,
  naming: 'index.js',
  target: 'node',
  format: 'esm',
  external: EXTERNAL,
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}
