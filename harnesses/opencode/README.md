# @agent-pets/opencode

Agent pets for [OpenCode](https://opencode.ai). These are small pets for your agent's terminal that walk in a 2-row strip at the bottom of the screen. They play while you're idle and look busy while the agent works.

## Install

```sh
opencode plugin add @agent-pets/opencode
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
- Your pets are saved in `~/.agent-pets/opencode/pets.json`. Each agent keeps its own pets, so the ones you add here stay in OpenCode.

Try the pets in your browser at https://ibizabroker.github.io/agent-pets/. The source is at https://github.com/ibizabroker/agent-pets. MIT licensed.
