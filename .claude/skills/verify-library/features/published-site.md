# Serve and adopt

The main site build puts the library under `site/dist/library/`, which GitHub Pages serves at `https://ibizabroker.github.io/agent-pets/library/`: `index.json`, and each pet's `pet.json`, `sheet.png`, `blocks.json` and `thumb.png` under `pets/<id>/`. `/pet adopt <id>` downloads from it and checks each pet before installing. `verify.ts adopt` runs those checks against any base URL that ends in `library/`.

## Sub-features

- `site-local` serves a fresh library build on 127.0.0.1 under a `library/` path, as Pages does.
- `site-adopt` passes every adopt check for each pet in `index.json`.
- `site-tamper` fails a served file whose bytes no longer match `index.json`.
- `site-live` serves an `index.json` from Pages that parses and whose pets pass `adopt`.
- `site-build` has `bun run build:site` write the library into `site/dist/library/`.

## How to get to it (user POV)

- A harness or the library page fetches `<base>/index.json`, then `<base>/<files.*.path>`.
- A person opens `https://ibizabroker.github.io/agent-pets/library/index.json` in a browser.

## Driving it with verify.ts

Preconditions:

- Baseline from the README.
- `<run>/site/dist/library` built from `library/test/fixtures/pets` as in [build.md](./build.md), with `--out <run>/site/dist/library`.

- **Serve.** Run `verify.ts serve <run>/site/dist --run <run>` in the background. It prints `serving <run>/site/dist at http://127.0.0.1:<port>/`. `<url>` below is that URL, and the library is at `<url>library/`.
- **Adopt locally.** Run `verify.ts adopt <url>library/ --out <run>/evidence/site/local`. Expect `index.json parses, format 1, pets [cat-1]`, four `sha256 matches index.json` lines, `82382 bytes in total`, `pet.json parses and agrees with index.json`, `blocks.json parses, sheetSha256 is the served sheet`, `sheet.png is 1200x336, index.json says 1200x336` and `thumb.png differs from the first sit frame in 0 pixels`. Exit 0. Read `<run>/evidence/site/local/cat-1/thumb.png` and see the sitting cat.
- **Tamper.** Append one byte to `<run>/site/dist/library/pets/cat-1/blocks.json` and adopt again into `local-tampered`. Expect `FAIL pets/cat-1/blocks.json 2915 bytes, sha256 differs from index.json ...` and a blocks.json parse `FAIL`. Exit 1.
- **Bad ids.** Run `verify.ts adopt <url>library/ --out <run>/evidence/site/ids dog-2 Bad`. Expect `FAIL dog-2 is not in index.json` and `FAIL id Bad: ...`.
- **Wrong base.** Run `verify.ts adopt <url> --out <run>/evidence/site/wrong`. Expect `FAIL <url>index.json answered 404`, exit 1.
- **Path escape.** Run `curl -s -o /dev/null -w '%{http_code}' --path-as-is '<url>..%2f..%2fetc/passwd'`. Expect `403`.
- **Live.** Run `verify.ts adopt https://ibizabroker.github.io/agent-pets/library/ --out <run>/evidence/site/live`. Every pet in the live index passes, exit 0.
- **Site build.** Run `bun run build:site`, then `bun run preview:site` in the background (Vite prints its URL) and `verify.ts adopt <vite-url>library/ --out <run>/evidence/site/preview`. The pets are the real `library/pets`. A missing file makes the Vite preview answer 200 `text/html`, which `adopt` reports as a FAIL. Remove `site/dist` afterwards, it is git-ignored.

## Gotchas

- Vite's preview server answers 200 `text/html` for a path with no file. `adopt` fails a non-`.html` URL that answers `text/html`. A hand check with `curl -I` must read the content type, and a body check must parse the JSON, because the status alone proves nothing.
- The base URL must end in `library/`. The site root serves the harness site, not the library.
- The live index holds the real pets, so a fixture `cat-1` conflicts with the live `cat-1` in `check`. Use a stand-in live site there (see [check.md](./check.md)).
- Pages can answer 404 for a while after a deploy. Rerun `doctor` before calling the live site down.
