# toolchain

Personal Claude Code plugin marketplace (`local`) with one plugin, `toolchain`.

| Skill | What it does |
|---|---|
| `/open` | Open a file or folder |
| `/ticket` | Take a ticket from requirements to open pull requests |
| `ticket-loop` | Workflow that `/ticket` starts to implement, review, test and fix until the ticket passes |
| `/toolchain:code-review` | Review local changes, a branch, a PR or several repos together |
| `/find-cause` | Find why something failed by checking logs against the code |
| `/retro` | Look back on a session and suggest improvements to the agent's setup |
| `writing-for-agents` | Style guide for skills, `AGENTS.md` and `CLAUDE.md` |
| `write-prod-release-message` | Draft a "Prod Update" announcement |

| Agent | What it does |
|---|---|
| `code-reviewer` | Reviews a change without editing it, for `code-review` |
| `ticket-implementer` | Writes the code and tests for one step of a ticket |
| `ticket-tester` | Runs a ticket's branches in the test environment, without editing them |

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
`code-review` asks only when it needs a PR command;
`write-prod-release-message` works without one; the others need none. Never put credentials there.

## Credits

`retro` and `writing-for-agents` are adapted from
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT, licence in each folder).

## Change a skill

Edit it under `toolchain/skills/`, bump `version` in `toolchain/.claude-plugin/plugin.json`, run
`claude plugin update toolchain@local`, then restart Claude Code. After a change to
`toolchain/workflows/ticket-loop.js`, run `node toolchain/tests/ticket-loop.test.mjs`.
