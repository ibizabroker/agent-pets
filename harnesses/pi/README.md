# @agent-pets/pi

Agent pets for [Pi](https://pi.dev) and [omp](https://github.com/can1357/oh-my-pi). These are small pets for your agent's terminal that walk in a 2-row strip at the bottom of the screen. They play while you're idle and look busy while the agent works.

## Install

For Pi:

```sh
pi install npm:@agent-pets/pi
```

For omp:

```sh
omp plugin install @agent-pets/pi
```

A pet appears the first time you start.

## Commands

Type these at the prompt.

| Command                                  | What it does                                     |
| ---------------------------------------- | ------------------------------------------------ |
| `/pet add [cat\|duck\|crab\|dog] [name]` | Add a pet. Kind and name are random if left out. |
| `/pet rename <name> <new name>`          | Give a pet a new name.                           |
| `/pet remove <name>`                     | Send a pet home.                                 |
| `/pet list`                              | Show your pets.                                  |
| `/pet ball`                              | Throw a ball for your pets to chase.             |
| `/pet hide` / `/pet show`                | Hide the pets, or bring them back.               |
| `/pet help`                              | Show these commands.                             |

## Notes

- Terminals with kitty graphics, such as kitty, Ghostty and WezTerm, show the pets as pictures. Other terminals show them as text blocks. Set `AGENT_PETS_DRAW=block` to always use blocks.
- Your pets are saved in `~/.agent-pets/pi/pets.json` for Pi and `~/.agent-pets/omp/pets.json` for omp. Each agent keeps its own pets.

Try the pets in your browser at https://ibizabroker.github.io/agent-pets/. The source is at https://github.com/ibizabroker/agent-pets. MIT licensed.
