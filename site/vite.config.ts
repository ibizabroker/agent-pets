import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const BASE = '/agent-pets/';
const TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.png': 'image/png',
};

const devLibrary = (): Plugin => ({
  name: 'agent-pets-dev-library',
  apply: 'serve',
  configureServer(server) {
    const out = resolve(import.meta.dirname, 'node_modules/.cache/agent-pets-library');
    rmSync(out, { recursive: true, force: true });
    execFileSync('bun', ['scripts/build.ts', '--out', out], {
      cwd: resolve(import.meta.dirname, '../library'),
      stdio: 'ignore',
    });
    const prefix = `${BASE}library/`;
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '').split('?')[0] ?? '';
      const file = path.slice(prefix.length);
      const served = path.startsWith(prefix) && (file === 'index.json' || file.startsWith('pets/'));
      const target = resolve(out, file);
      const type = TYPES[target.slice(target.lastIndexOf('.'))];
      if (
        !served ||
        !target.startsWith(out + sep) ||
        !type ||
        !statSync(target, { throwIfNoEntry: false })?.isFile()
      ) {
        next();
        return;
      }
      res.setHeader('Content-Type', type);
      res.end(readFileSync(target));
    });
  },
});

export default defineConfig({
  base: BASE,
  plugins: [devLibrary()],
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        library: resolve(import.meta.dirname, 'library/index.html'),
      },
    },
  },
});
