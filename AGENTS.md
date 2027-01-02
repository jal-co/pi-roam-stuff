# For agents working here

Plugins for Pi Roam: one folder each under `plugins/`, and the build of their layout classes in `ui/`. This repository is public.
`CLAUDE.md` is this file.

## Before you change anything

- Read Pi Roam's own docs instead of guessing: the `pi__docs__tools` tools (start with `pi:pi-roam`, `pi:plugins`), or
  `docs/` in the installed package.
- Import only what plugins may: `@earendil-works/pi-roam/v1…` and the host packages. Never the base's `src/`, another
  plugin's folder, or `@base-ui/react/*` parts the build refuses.
- Prefer Pi Roam's extension points (registries, component tokens, commands, mention types) over CSS on its private class
  names. Where the theme must style its pages, use its `data-*` attributes.

## Rules

- **Stored data.** A change to a stored schema, even an optional field, needs its version bumped and `migrate` to take the
  old one, or the plugin won't load. Check this again right before an apply.
- **`package.json`.** Leave out `peerDependencies` and `dependencies`: a changed one puts a folder plugin in "needs install".
- **The parts.** Read the `pi-roam-primitives` skill. Draw with [Primitives](https://github.com/jal-co/pi-roam-primitives)
  (`jalco.primitives`), a repository of its own: have it in `requires`, and the plugin in the `primitives.web.ts` line of
  `shared/copy.mjs`. A part two plugins need and it lacks goes in there first. Once that is published, copy its
  `primitives.web.ts` to `shared/`, run `node shared/copy.mjs`, and give the part Pierre Dark's look in
  `plugins/pierre-theme/primitives.ts`.
- **Layout classes.** A plugin's Tailwind classes are for its layout and its own surfaces, never a part's look. List the plugin
  with its scope in `DRAWN` in `ui/build.mjs` and import `./drawn/layout.css`; icons come from `./drawn/icons.js`. They reach
  what is in `data-ui="<scope>"`: put it on the plugin's outermost element and on each `Content` that floats. What another
  plugin draws in there (a request's form) goes in an element with `data-guest-of="<scope>"`. Nothing merges classes: of two
  that clash, pass only one. Run `npm run build` in `ui/` after a new class or icon, and commit `drawn/`.
- **Shared code** that isn't a part is in `shared/`. Change it there and run `node shared/copy.mjs`, never a
  plugin's copy; `--check` finds one that differs.
- **Nothing of Pi's own look** (`@earendil-works/elanor-react`, `ErrorLine`, `RowSheet`…) in what we draw: use Primitives. Exceptions: rows inside Pi's Settings lists, Pi's Share sheet, and the sidebar's collapse trigger.
- **Changed copies** (roam-secrets, autocompact) keep their `name`, `LICENSE` and credit. jalco-sidebar, a copy of Threads, jalco-roam-git, a copy of GitHub, and connections, a copy of Connections, have names of their own; they keep the `LICENSE`, the credit, and the original's name on what they store (`stored.ts`). Never push to their originals.
- **Colours** are Pi Roam's `--semantic-*` tokens, or the layout classes' names for them. No fixed colours outside the palette.
- **Screens.** Check a change at 1280, 962×676 (a foldable) and 390 wide. What hover shows needs another way in by touch.
- **Secrets.** Keep keys in memory on the server, never in a file, a log, an error or the page. Pass values to a shell as
  arguments, never inside its script.
- **People decide.** Only the Command session's agent may launch a task without a press, for work the person approved in
  its chat; other agents launch nothing. Nothing here pushes, merges or forces. A worktree goes without a press only
  once its pull request is merged and nothing in it would be lost.
- **No pull requests.** Work lands on `main` directly: ask once to push it there, never to open a PR.
- **A screenshot in each README.** `screenshot.webp` in the plugin's folder, under the README's first paragraph, with alt
  text. Take it from a browser test with made-up data, with `readmeShot` of `shared/test/readme-shot.mts`, and take it
  again when the look changes.
- **Nothing private.** No real issue ids, names of customers, hosts or home folders, in code, tests or screenshots.

## Checking

Run `node check.mjs` before every commit and push: the copies, the types and every test, in a browser too, of each plugin
changed since `origin/main`, or of those you name. It prints what it couldn't run. `hooks/pre-push` refuses a plugin that
hasn't passed as it is pushed; `git config core.hooksPath hooks` turns it on in a new clone. An error that was on main
already gets fixed or reported, never filtered out. After an apply, check that each plugin says `loaded`, and look at the
page.

Component tests (`test/*.test.tsx`) run in a browser. A plugin drawn with Primitives starts the file with
`// roam-test: plugins ../primitives` and gives `componentPage` its web facet in `facets`. What a real server can't be made
to answer is served with `shared/test/stand-ins.ts`.

Try a changed prompt for a small model on made-up input before an apply, from an empty folder:
`claude -p --model claude-haiku-5-5 --tools "" --system-prompt "$PROMPT" < input.txt`, with a Claude token from 1Password in
`CLAUDE_CODE_OAUTH_TOKEN`.

## Commits

Conventional Commits, one change each, with the plugin's `CHANGELOG.md` updated. No mention of AI tools as authors. Credit
code and ideas from elsewhere in `CREDITS.md`, with their license; don't copy from a repository that has none.
