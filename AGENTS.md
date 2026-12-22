# Working on Argument Topology

For people and AI agents. Read this first, then [TASKS.md](TASKS.md).

## Principles

1. **Simple beats clever.** A student should understand the screen without help.
2. **One file for users.** `index.html` holds the whole app and works offline.
3. **Every button earns its place.** Before adding one, look for one to replace or tuck away.
4. **Plain words.** Say "reason" and "objection", not jargon.
5. **People do the thinking.** The app and agents may ask, draft and challenge. They never decide whether an argument is right, and never invent evidence.
6. **Work is never lost.** Every change can be undone. Old maps always open.
7. **Private by default.** No accounts, no tracking.

## Commands

```
npm install      once, for the test tools (needs Node and Chrome)
npm run build    joins src/ into index.html and the skill's checker
npm test         works through the app in Chrome
npm run format   tidies the code
```

`node tests/run.js text share` runs only those scenarios. Screenshots go to `tests/.output`; look at them after any visual change.

## Where things are

| Path | What it is |
|---|---|
| `src/page.html` | The page itself |
| `assets/` | Logo, app icon and README pictures |
| `src/css/`, `src/js/` | Styles and scripts, one topic per file |
| `src/js/format.js` | The text format. No page code, so tools can reuse it |
| `skills/argument-map/` | The skill for agents. `check.js` is built from `src/`; edit `src/skill/check.js` |
| `build.js` | The order the parts are joined in |
| `tests/scenarios/` | One file per feature |
| `docs/FORMAT.md` | How to write a map as text |
| `docs/NOTES.md` | Why things are the way they are |

## Rules

- Edit `src/`, never `index.html` or `skills/argument-map/check.js`. Build, then commit them together.
- The scripts share one scope, so names must be unique across `src/js/`.
- No libraries inside the app. Ask before adding any dependency.
- Never rename the browser storage names in `src/js/core.js`; people's maps live there.
- A new feature comes with a test. A bug fix comes with a test that failed before it.
- Commit messages describe the change and nothing else. No AI signatures, co-author lines or session links.
- Never commit passwords, keys or student work. This repository is public.

## Working side by side

1. Take a task in `TASKS.md`: put your name on it and commit that first.
2. Work on your own branch, on one topic, in as few files as you can.
3. If `index.html` conflicts, do not merge it by hand. Merge `src/`, then build again.
4. Before you finish: `npm run format`, `npm run build`, `npm test`, one line in `CHANGELOG.md`, and tick the task.
