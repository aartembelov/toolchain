# toolchain

Personal Claude Code plugin marketplace (`local`) with one plugin, `toolchain`.

| Skill | What it does |
|---|---|
| `/open` | Open a file, folder or uncommitted diff |
| `/ticket` | Take a ticket from requirements to open pull requests |
| `/find-cause` | Find why something failed by checking logs against the code |
| `write-prod-release-message` | Draft a "Prod Update" announcement |

## Install

```bash
git clone git@github.com:aartembelov/toolchain.git ~/.claude/local-plugins
claude plugin marketplace add ~/.claude/local-plugins
claude plugin install toolchain@local
```

## Your own details

The skills are generic. Company or machine details (URLs, tools, commands, product names) live
outside this repo, in `~/.claude/toolchain-memory/<skill>.md`, and each skill that needs them reads
its file first. `/ticket` and `/find-cause` ask when theirs is missing;
`write-prod-release-message` works without one; `/open` needs none. Never put credentials there.

## Change a skill

Edit it under `toolchain/skills/`, bump `version` in `toolchain/.claude-plugin/plugin.json`, run
`claude plugin update toolchain@local`, then restart Claude Code.
