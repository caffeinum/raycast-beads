# Beads for Raycast

Your [beads](https://github.com/gastownhall/beads) (`bd`) task list in Raycast — browse, claim, close, comment, and file beads without leaving the keyboard.

- **Beads Tasks** — open work grouped by status (in progress · blocked · open), searchable by title/id/assignee; detail pane shows description, metadata and the comment thread. Actions: Claim (start), Close (⌘D), Mark Blocked, Back to Open, Comment (⌘↩), Copy id.
- **Beads Ready** — `bd ready`: what has no open blockers.
- **New Bead** — a form: title, description, priority, type, assignee.

It shells out to the `bd` CLI and reads `--json` — no db files are touched, so it works with whatever bd version you run and alongside every other reader of the same db.

## Setup

1. Install beads: `brew install beads` (or `npm i -g @beads/bd`).
2. `npx ray build -e dev` in this folder installs the extension into Raycast (no dev server needed); `npm run dev` for hot reload while hacking.
3. Preferences: **bd binary** (absolute path — Raycast runs with a minimal PATH; default `/opt/homebrew/bin/bd`), **BEADS_DIR** (default `~/.beads`, bd's global db; leave empty for bd's own repo-local-first resolution), **Actor name** (`BEADS_ACTOR`, who your writes are recorded as).

## Why shell out

bd's db is dolt; its format is bd's business. `bd list --json` / `bd ready --json` / `bd comments --json` are the supported surface, and refusing to bypass them is what keeps this extension correct across bd versions — and honest: when bd refuses something ("cannot close: blocked by open issues […]"), you see bd's words in the toast, not a generic error.

MIT.
