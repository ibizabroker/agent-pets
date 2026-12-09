# agent-pets library

`library/` holds the pets people adopt with `/pet adopt <id>`, and the Bun scripts that build them. The site deploy serves the build at `https://ibizabroker.github.io/agent-pets/library/`.

Read [DESIGN.md](DESIGN.md) before you change anything here. It holds the pet format, ids, hosting, the build and the checks.

## Pets

- Anyone can add a pet that follows the rules in DESIGN.md. Commit its drawing function as `pets/<id>/draw.ts`, next to its `pet.json` and `blocks.json`.
- Start a pet with `bun run new <species>`, which picks the next unused id. Never reuse an id. Retire a pet by deleting its folder and adding the id to `retired.json`.
- Keep frames at 100×84 and the box at 5 columns by 2 rows, the same as the starter pets.
- Leave `sheet.png`, `thumb.png` and `index.json` to the build. They are never committed.
- Draft `blocks.json` with `bun run blocks <id>`, then polish it by hand. Open eyes need enough contrast to read while the pet walks.
- Bump `version` in `pet.json` whenever a pet's art changes, and `format` only when the files change shape.
- Review new or changed pets on one shared page from `bun run artifact <id...>`, never one page per pet.

## Checks

Run these from `library/` before you call a change done:

```sh
bunx oxlint .
bunx oxfmt --check .
bun run typecheck
bun test
bun run check
```

- `bun run check` builds every pet and compares it with `origin/main` and the live `index.json`. Pass `--base <ref>` when there is no `origin` remote.
- The `Library` workflow runs these on every PR that touches `library/`, `packages/sprites` or `packages/core`. The main CI skips library-only PRs, so don't run the harness suite or rebuild harness bundles for library work.
- Prove each change to library code with the `verify-library` skill.
- A change to `packages/sprites/src/draw.ts` or `ctx.ts` can change library sheets. Run `bun run check` for it too.

## Code and commits

- Write no comments in code, and always use braces on `if`, `for` and `while` bodies.
- Write commits as Conventional Commits in lower case with the `library` scope, for example `feat(library): add frog-1`. No trailers.
- Keep each commit to about 100 lines, so each is easy to review and revert. A pet's `draw.ts` may go in one commit.
