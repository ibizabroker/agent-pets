# Ball

`/pet ball` throws a ball into the strip. Pets that are awake chase it and kick it for up to 15 seconds and 8 kicks, then it disappears.

## Sub-features

- `ball-throw`: a toast `Threw a ball.` appears and a ball shows in the strip (`●` in block mode).
- `ball-chase`: awake pets run toward it, faster than they walk.
- `ball-play`: a pet next to the ball switches to its play pose and kicks it, with a pause between kicks.
- `ball-expire`: the ball is gone after about 15 seconds or 8 kicks.

## How to get to it (user POV)

- Type `/pet ball` at the Claude Code or OpenCode prompt.

## Driving it with Rex

Preconditions: at least one awake pet. `bin/launch.sh block` makes the ball easiest to see.

- **Throw:** `bin/send.sh "$RUN" "/pet ball" 1`. The capture has the toast, and `bin/strip.sh "$RUN"` shows `●`.
- **Chase and play:** run `bin/strip.sh "$RUN"` every second for about 6 seconds. Pets move toward `●`. When two pets reach it, their glyphs overlap and both stay visible.
- **Expire:** about 16 seconds after the throw, `bin/strip.sh "$RUN"` shows no `●`.

### OpenCode

Launch with `bin/launch.sh opencode`. The recipe is the same: `bin/send.sh "$RUN" "/pet ball" 1` shows the toast `Threw a ball.`, and `bin/strip.sh "$RUN"` shows `●` in the last 2 rows. Poll `strip.sh` every second for about 16 seconds to watch the chase and the expiry.

### Pi

Launch with `bin/launch.sh pi block`. `bin/send.sh "$RUN" "/pet ball" 1` shows ` Threw a ball.` in the chat, and `bin/strip.sh "$RUN"` shows `●` in the 2 rows under the footer. Poll as above.

### Kilo

Launch with `bin/launch.sh kilo block`. `bin/send.sh "$RUN" "/pet ball" 1` shows the toast `Threw a ball.`, and `bin/strip.sh "$RUN"` shows `●` in the 2 rows under the footer. Poll as above.

### omp

Launch with `bin/launch.sh omp block`. `bin/send.sh "$RUN" "/pet ball" 1` shows ` Threw a ball.` in the chat, and `bin/strip.sh "$RUN"` shows `●` in the 2 rows under the prompt box (seen at the right of the lower strip row). Poll as above.

## Gotchas

- Sleeping pets ignore the ball. If every pet is asleep, send any prompt to wake them, or relaunch.
- The ball can sit on the top row while it's in the air. Look at both strip rows.
