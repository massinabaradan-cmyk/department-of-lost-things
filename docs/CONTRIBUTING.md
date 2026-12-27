# Working on this in parallel
- You own only the files your task names. Others are editing the rest at this moment. If another file has a real bug that blocks you, make the
  smallest possible fix with an exact edit, re-read it first, and mention it in your report. Never reformat or rewrite files you do not own.
- Do not run git. Do not install anything. Do not touch the network. Do not start other agents.
- 4 CPU cores are shared by everyone: keep each test or picture run under a minute, close browsers you open, never leave a process running.
- Test page: `tests/browser.mjs` serves the repo on a free port. A failing import in someone else's half-written file can break the page for a
  moment: check the error names your file before you debug; otherwise wait 30 seconds and try again.
- Code style: compact modern JS like the existing files, short comments that say why, no dead code, no TODOs, no placeholder content.
- Verify by looking: render pictures, open them with the Read tool, and improve what looks weak. Do at least two rounds of look-and-improve.
- Report in under 200 words: what works and how you checked it, what does not, picture paths, anything others must know.

## Pace
Token and time budgets are tight, and a previous round was cut off with nothing on disk. Read only what you need, **write complete files early** (within your first
ten steps), then test, look and improve. Aim to finish in about 40 tool calls. Do not deliberate at length; a good version on disk beats a perfect plan.
Partial work from earlier authors is in the tree and is good: build on it, do not start over.
