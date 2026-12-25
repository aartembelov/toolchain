---
name: write-prod-release-message
description: Draft a "Prod Update" release announcement message for a shipped feature, fix, or improvement, following the team's established format and tone
---

# Write Prod Release Message

Use this skill when the user asks to:

- write, draft, or prepare a "prod update" / "prod release" message
- announce a shipped feature, fix, or improvement to the team
- summarize a change for a release notes / changelog post (Slack, email, etc.)

## Before writing

Read `~/.claude/toolchain-memory/write-prod-release-message.md` if it exists: it holds this team's
product names, audiences and example wording. Prefer its examples to the generic ones below.

Ground the message in the actual change — do not invent details.

1. Identify the change: recent commits (`git log`), the diff (`git diff`
   or `git show`), a PR description, or a ticket/OpenSpec change the user
   points you to. If the user already described the change earlier in the
   conversation, that's a valid source too.
2. Identify:
   - **What actually changed**, in plain terms (no code, no file paths, no
     internal endpoint/route names).
   - **Who is affected** — customers, a specific internal team
     (ops, support, sales), or another engineering team.
   - **The concrete before/after**: what was broken or missing, and what
     is true now.
   - Any **measured impact** if available (a percentage, a time saved, an
     error rate) — use it if the user has it, never fabricate a number.
   - Whether there's a natural **follow-up** (a planned next phase, a
     known remaining gap, a related fix still in progress).
   - Anyone who should be **credited** (a person who reviewed, tested,
     unblocked, or otherwise supported the release — not just the author).
3. If any of the above is unclear or missing, ask the user rather than
   guessing — especially the audience and the impact.

## Format

```text
Prod Update: <Title>

What's new
<paragraph or bullets>

Why it matters
<paragraph or bullets>

Next steps
<paragraph — omit this section entirely if there is no real follow-up>

Notes
<credits, links, caveats — omit this section entirely if there is nothing to add>
```

- `What's new` and `Why it matters` are **always present**. `Next steps`
  and `Notes` are **optional** — only include them when there's real
  content, never as empty filler sections.
- Do not add sections beyond these four names.

### Title

- Always starts with `Prod Update: `.
- Title Case, short (roughly 3-7 words after the colon), names the
  surface and the nature of the change: `Refreshed Account
  Settings`, `Fixed Report Exports in Admin`, `Faster Search Results`.
- Pattern by change type:
  - New/rebuilt surface → `Refreshed <Surface>` / `Refined <Surface>`
  - Bug fix → `Fixed <What> in <Where>`
  - Performance → `Faster <Thing>`
  - New capability → `<Surface> <New Capability>` (e.g. `Admin Bulk User Import`)
  - Multiple unrelated changes in one release → `<Surface> Fixes & <New
    Thing>`

### What's new

- Describe the change itself, in the language of what the user/reader
  observes — never in terms of code, config, endpoints, or file names.
  ("Exports now include every row" is the right altitude; naming the
  endpoint that was patched is not.)
- One paragraph for a single cohesive change. Use a bullet list only when
  the release bundles two or more genuinely distinct changes.
- For a fix, name the concrete symptom that existed before ("exports were
  silently dropping rows") — don't just say "we fixed
  a bug."

### Why it matters

- Frame from the affected audience's point of view: what do they get, or
  what pain goes away. Name the audience explicitly if it's not
  "customers" (e.g. "Support teams using the admin console...").
- For fixes, state the consequence of the bug (what could have gone wrong
  or did go wrong) as well as the resolution.
- Use a bullet list only if `What's new` also used one, matching item for
  item.
- Keep to 1-3 sentences (or one line per bullet) — this is not the place
  to re-explain the mechanism.

### Next steps (optional)

- Only include when there's a genuine, specific follow-up: a planned
  phase, ongoing monitoring, a related gap already identified. One or two
  sentences.
- Do not write vague filler like "we'll keep improving this" unless that
  is genuinely the only true statement available.

### Notes (optional)

- Credits: `Thanks @name for <specific thing they did>` — be specific
  about what they helped with, not just a name-drop.
- Links or caveats can live here too (e.g. "check the statistics here",
  "same issue as here") — use placeholder phrasing like `here` for a link
  the user will attach themselves; do not fabricate a URL.

## Tone

- Written for a broad, mixed internal audience (not just engineers) —
  explain impact in terms of the product/business outcome, not
  implementation detail.
- Confident and concise. No hedging, no marketing fluff, no exclamation
  marks.
- Plain sentences, not headers-and-sub-bullets for every clause. Bullets
  are the exception (multi-item releases), not the default.

## After drafting

Show the draft and ask if the title, level of technical detail, or
inclusion of Next steps/Notes should be adjusted — these are the parts
most likely to need the user's judgment (audience, whether a follow-up is
committed, who to credit).
