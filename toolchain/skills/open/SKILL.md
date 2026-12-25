---
name: open
argument-hint: "[diff|code|reveal] <path or description>"
description: Open a file or folder for the user on their Mac — text/code in VS Code (`code`), everything else (PDF, images, office docs, HTML, apps) with macOS `open`. Accepts a path OR free text like "tasks", "the proposal", "design doc", "last screenshot" and resolves it to the right file from conversation context or a search. Use for `/open <anything>` and whenever the user asks to open, show, or pull up a file in their editor/viewer ("open the tasks file", "show me the spec in vscode", "pop open that pdf"). Also shows a file's uncommitted git diff in the Claude Code sidebar ("open diff tasks", "show the diff of that file").
---

# Open

Resolve what the user means to one concrete path, then open it with the right command. Act, don't narrate — the user wants the file on screen.

## 0. Read the mode

An optional first word picks the mode; the rest is the target. If the whole input is an existing path, or nothing follows the word, it is a target, not a mode.

| Input | Does |
|---|---|
| `/open <target>` | Open in the app from section 2, and show its diff in the sidebar if it has one |
| `/open diff <target>` | Sidebar diff only |
| `/open code <target>` | VS Code only |
| `/open reveal <target>` | Reveal in Finder only (`open -R`) |

## 1. Resolve the target

Try in order; stop at the first that yields a confident match:

1. **It's a path** (contains `/`, `~`, or a file extension and exists): expand `~`, resolve relative to the cwd, use it.
2. **Conversation context**: free text usually refers to something just created or discussed. Match it against files you wrote, read, or mentioned this session. Example: right after an OpenSpec change was proposed, `tasks` means `openspec/changes/<that-change>/tasks.md`; `proposal`/`design`/`spec` map the same way.
3. **Search the cwd**: find files whose name or path matches the words (case-insensitive, fuzzy — `tasks` matches `tasks.md`, `TASKS.txt`). Skip `node_modules`, `.git`, `dist`, `build`, `.next`.
   ```bash
   rg --files --hidden -g '!{.git,node_modules,dist,build,.next}' | rg -i '<words>'
   ```
   For OpenSpec-flavoured words with no conversation hint, prefer the most recently modified match under `openspec/changes/` (excluding `archive/`).

Multiple matches: pick the most recently modified when one is clearly the live one (e.g. the newest active change). If it's a genuine toss-up, list the top few and ask which — a wrong file costs more than one question. No match: say what you searched and ask.

## 2. Pick the command

| Target | Command |
|---|---|
| Text/code/config/markdown/logs (`.md .ts .py .json .yaml .sql .txt .env.example`, extensionless text, etc.) | `code <path>` |
| A directory | `code <path>` |
| PDF, images, video/audio, office docs (`.docx .xlsx .pptx`), `.html`, `.app`, archives, other binaries | `open <path>` |

User wording overrides the table: "in vscode/code/editor" → `code`; "in browser/preview/finder" → `open` (`open -R <path>` to reveal in Finder). Unsure if a file is text → `file <path>`.

To jump to a line (e.g. the user said `foo.ts:42`), use `code -g <path>:<line>`.

## 3. Sidebar diff

For `diff` mode, and for plain `/open` on a text/code file, call `mcp__toolchain__open_diff` with the file's absolute path. Skip it for directories and for anything opened with `open`.

The tool decides whether there is something to show: with no changes, or for a git-ignored file, it opens nothing and says so. In plain mode ignore that answer, and ignore a git error (the file may be outside a repo). In `diff` mode report it. Do not print the diff in chat.

If the tool is unavailable, in `diff` mode tell the user to type `/diff` and click the file; you cannot run that yourself.

## 4. Run and report

Quote the path. Reply with one line: `Opened <relative path> in VS Code` (or `with open`), adding `, diff in sidebar` when the pane opened. If the tool said the terminal is too narrow, say that instead. Nothing else unless you had to choose between candidates — then name the runner-up so they can redirect you.
