![agent-pets: a cat, a duck, a crab and a dog sitting under a terminal prompt](site/public/banner.png)

Pets that live at the bottom of your agent's terminal. They wander while you're idle, look busy while the agent works, and chase a ball when you throw one. [Try them out in your browser](https://ibizabroker.github.io/agent-pets/).

## Install

| Agent                                                   | Command                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Claude Code](https://code.claude.com/docs/en/overview) | `claude plugin marketplace add ibizabroker/agent-pets`<br>`claude plugin install agent-pets@agent-pets` |
| [OpenCode](https://opencode.ai)                         | `opencode plugin add @agent-pets/opencode`                                                              |
| [Kilo](https://kilo.ai/cli)                             | `kilo plugin @agent-pets/kilo --global`                                                                 |
| [Pi](https://pi.dev)                                    | `pi install npm:@agent-pets/pi`                                                                         |
| [omp](https://github.com/can1357/oh-my-pi)              | `omp plugin install @agent-pets/pi`                                                                     |

Restart the agent after you install. A pet appears the first time it starts.

## Commands

Type these at the agent's prompt.

| Command                         | What it does                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `/pet add [kind] [name]`        | Add a pet. The kind is cat, duck, crab, dog or an adopted pet's id. Kind and name are random if left out.         |
| `/pet rename <name> <new name>` | Give a pet a new name.                                                                                            |
| `/pet remove <name>`            | Send a pet home.                                                                                                  |
| `/pet list`                     | Show your pets.                                                                                                   |
| `/pet ball`                     | Throw a ball for your pets to chase.                                                                              |
| `/pet adopt <id>`               | Bring a pet in from the [library](https://ibizabroker.github.io/agent-pets/library/), such as `/pet adopt cat-2`. |
| `/pet unadopt <id>`             | Send an adopted pet back to the library.                                                                          |
| `/pet hide` / `/pet show`       | Hide the pets, or bring them back.                                                                                |
| `/pet help`                     | Show these commands.                                                                                              |

You can keep up to 3 pets in each agent.

## Notes

- Terminals with kitty graphics, such as kitty, Ghostty and WezTerm, show the pets as pictures. Other terminals show them as text blocks. Set `AGENT_PETS_DRAW=block` to always use blocks.
- In Claude Code, `/pet force-image on` shows pictures in a terminal that supports them but isn't detected, such as Rex.
- Each agent keeps its own pets, in `~/.agent-pets/<agent>/pets.json`.
- An adopted pet is installed once, in `~/.agent-pets/library/`, and every agent can add it. `/pet unadopt` takes it away from all of them.

## How it works

- The pets live in a strip 2 rows tall, and each pet takes 5 columns of it. The strip updates 8 times a second.
- Every frame is drawn ahead of time as a 100×84 PNG. A pet walks at 8 to 12 frames a second, sits at 4 and sleeps at 2. The dog plays at 20.
- With kitty graphics, each frame is shown as an image. Without it, each pet has its own drawing in colored block characters, 5 cells wide and 2 rows tall.
- When nothing happens for 3 minutes and the agent isn't working, the pets fall asleep. They wake up when the agent starts working.
- If you have the same agent open in several windows, they share one set of pets. A pet you add in one window shows up in the others within 2 seconds.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
