# Approval artifact

`bun run --cwd library artifact <id> [<id> ...]` fills the approval template with each pet's drawing function, `pet.json` and `blocks.json`, and writes one self-contained HTML page holding every pet under review. The owner opens it as a Claude artifact to approve the pet: the art animates at the shipped size and cycles through the poses, beside the block version and a 4x nearest-neighbor pixel-check view. This recipe proves behavior only. The page's layout is changing, so read the screenshots for the pet, its facts and its motion, not for where things sit.

## Sub-features

- `artifact-write` writes the page to `--out` (default `library/dist/artifact/<name>.html`, `<name>` being the id or `review`) and prints `wrote <path> (<n> bytes)`.
- `artifact-self-contained` loads nothing from the network. The pet data, the block data and the script are inline.
- `artifact-data` embeds a `pet.json` and `blocks.json` that `library/src/format` parses.
- `artifact-animates` redraws over time, and the pose it shows changes, so two screenshots taken apart differ.
- `artifact-facts` shows the id, species, version, format, facing and whether `blocks.json` exists.
- `artifact-several` takes several ids and writes them into one page.
- `artifact-missing` fails on an id with no pet folder with one line and exit 1.

## How to get to it (user POV)

- `bun run --cwd library artifact <id> [<id> ...] [--pets dir] [--out file]`, then the owner opens the page as a Claude artifact.

## Driving it with verify.ts

Preconditions:

- Baseline from the README.
- Chrome at `/Applications/Google Chrome.app`.

- **Write.** `bun run --cwd library artifact cat-1 --pets <run>/work/pets --out <run>/site/artifact/cat-1.html`. Stdout is `wrote <run>/site/artifact/cat-1.html (<n> bytes)`, exit 0 (for example 24838 bytes for the fixture cat, which changes with the template).
- **Self-contained.** `grep -cE 'https?://' <page>` prints `0`.
- **Data.** Pull the body of `<script type="application/json" id="pet-data">`, `JSON.parse` it to an array with one `{ pet, blocks }` entry per id, and pass `[0].pet` to `parsePetJson` and `[0].blocks` to `parseBlocksJson(blocks, pet)` from `library/src/format`, with `bun -e` from the repo root. Expect `cat-1` and the blocks keys `format,sheetSha256,palette,right`.
- **Animates.** A run serves one folder at a time, so first run `verify.ts stop --run <run>` if it serves anything. Serve `<run>/site/artifact` with `verify.ts serve` in the background, then run `verify.ts shots <url>cat-1.html --out <run>/evidence/artifact/live --count 3 --every 3300 --eval "document.querySelector('.pet-pose').textContent"`. The pose word moves on between shots: `"walking"`, `"sitting"`, `"sleeping"`. Then `verify.ts diff <run>/evidence/artifact/live/shot-1.png <run>/evidence/artifact/live/shot-2.png`. Expect `FAIL <n> of 784640 pixels differ` (for example 11269 for the fixture cat, which changes with the art and the timing), and that is the pass: the frames changed. Read `shot-2.png`. It shows the title `Cat` with its emoji, the facts `cat-1`, `cat`, version `1`, format `1`, facing `right` and `blocks.json`, the sitting cat at shipped size and as blocks, and the same cat in the 4x view.
- **Several.** Copy `<run>/work/pets/cat-1` to `cat-2` in the same folder and set `id` in the copy's `pet.json` to `cat-2`. `bun run --cwd library artifact cat-1 cat-2 --pets <run>/work/pets --out <run>/site/artifact/review.html` prints `wrote <run>/site/artifact/review.html (<n> bytes)` (34941 for the fixture cats), exit 0, and the page's `<title>` is `Pets for review (cat-1, cat-2)`. Parse `pet-data` as in **Data**: it is an array of 2 entries whose `pet.id` are `cat-1`, `cat-2`, in the order given. `bun run --cwd library artifact cat-1 cat-1 ...` prints `cat-1: named twice`, exit 1. Delete the `cat-2` copy afterwards. Without `--out` the page lands in the checkout's `library/dist/artifact/`, so always pass `--out` in a run.
- **Missing pet.** `bun run --cwd library artifact dog-9 --pets <run>/work/pets --out <run>/site/artifact/dog-9.html` prints `<run>/work/pets/dog-9: no such pet`, then bun's `error: script "artifact" exited with code 1`, exit 1. No file is written.
- **Usage.** `bun run --cwd library artifact` with no id prints `usage: bun run artifact <id> [<id> ...] [--pets dir] [--out file]`, exit 1.

## Gotchas

- Chrome's `--screenshot` flag, even with `--virtual-time-budget`, does not move the page's animation clock. Two such shots of this page came out identical (0 pixels differ), and another pair far apart differed, so the flag is not a proof either way. Use `verify.ts shots`, which screenshots a live page over real time. Chrome's `--timeout=<ms>` hung headless Chrome here.
- The pose changes every few seconds. Space shots by more than one hold (3300 ms here), or two shots can land on the same pose and differ only in the cat's frame.
- The `.pet-pose` selector is the one fragile part of the **Animates** step. If the template changes it, point `--eval` at whichever element holds the pose word.
- The artifact sandbox cannot load self-hosted fonts, so the page uses system font stacks.
- `--out` is a file path, not a folder. The command creates its parent folders.
