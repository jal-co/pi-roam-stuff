# Credits

## Work included here

| What | Where | From | License |
| --- | --- | --- | --- |
| jalco-sidebar | `plugins/jalco-sidebar` | Based on [Threads](https://github.com/dbachelder/pi-roam-threads) by Dan Bachelder, changed and renamed | MIT (`LICENSE` in the folder) |
| Roam Git | `plugins/jalco-roam-git` | A fork of GitHub in [PepijnSenders/pi-roam-plugins](https://github.com/PepijnSenders/pi-roam-plugins) by Pepijn Senders; its pull request view follows [T3 Code](https://github.com/pingdotgg/t3code)'s, © T3 Tools Inc. | MIT (`LICENSE` in the folder) |
| Roam Secrets | `plugins/roam-secrets` | [haytham818/pi-roam-plugins](https://github.com/haytham818/pi-roam-plugins) by haytham, changed | MIT (`LICENSE` in the folder) |
| Autocompact | `plugins/autocompact` | [andornaut/pi-roam-context-autocompact](https://github.com/andornaut/pi-roam-context-autocompact) by andornaut, changed | MIT (`LICENSE` in the folder) |
| Checklist | `plugins/checklist` | [utsengar/pi-roam-checklist](https://github.com/utsengar/pi-roam-checklist) by Utkarsh Sengar, changed and renamed | MIT (`LICENSE` in the folder) |
| Shared code | `shared` | Pane closing, the sidebar slot and the test helpers from [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo | MIT (`LICENSE` in the folder) |
| The plugin UI skill | `skills/pi-roam-plugin-ui` | Adapted from [Designing Pi Roam plugins](https://rcarmo.github.io/pi-roam-plugins/design/) by Rui Carmo | MIT |
| The plugin architecture skill | `skills/pi-roam-plugin-architecture` | Follows the guides of [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo | MIT |
| Subscriptions | `plugins/subscriptions` | [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo, changed and renamed | MIT (`LICENSE` in the folder, and `KINTSUGI-LICENSE.txt` by Lucas Meijer for the usage adapters) |
| Office | `plugins/office` | [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo, changed and renamed | MIT (`LICENSE` in the folder) |
| PowerToys | `plugins/powertoys` | [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo, changed and renamed | MIT (`LICENSE` in the folder) |
| Usage | `plugins/usage` | [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo, changed and renamed | MIT (`LICENSE` in the folder) |
| System Map | `plugins/systemmap` | [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo, changed and renamed | MIT (`LICENSE` in the folder) |
| The reviewer's instructions and rules | `plugins/guardrails` | [pi-auto-permissions](https://github.com/ogulcancelik/pi-extensions/tree/main/packages/pi-auto-permissions) by Can Celik, changed | MIT (`LICENSE` in the folder) |
| Components | `ui/src/components/ui`, built into each `kit/` | [shadcn/ui](https://ui.shadcn.com) | MIT |
| Their behaviour | bundled in `plugins/primitives/radix.js` | [Radix Primitives](https://www.radix-ui.com/primitives), © WorkOS | MIT |
| Search in a list | bundled in `plugins/primitives/radix.js` | [cmdk](https://cmdk.paco.me) | MIT |
| Icons | bundled in each `drawn/icons.js` | [Lucide](https://lucide.dev) | ISC |
| Class names | bundled in `kit/kit.js` | [class-variance-authority](https://cva.style), [cn](https://www.npmjs.com/package/cn) | Apache-2.0, MIT |
| Styles | each `drawn/layout.css` | [Tailwind CSS](https://tailwindcss.com), [tw-animate-css](https://github.com/Wombosvideo/tw-animate-css) | MIT |
| Geist, Geist Mono | `plugins/pierre-theme/fonts` | [Vercel](https://vercel.com/font), packed by [Fontsource](https://fontsource.org) | OFL 1.1 (`fonts/OFL.txt`) |
| Claude relay's server and test set-up | parts of `plugins/claude-relay/server.ts` and `test/relay.test.ts` follow its `plugins/claude-code` | [HazAT/pi-roam-plugins](https://github.com/HazAT/pi-roam-plugins) by Daniel Griesser | MIT |
| Claude's mark | `plugins/claude-relay/claude-mark.tsx`, `plugins/subscriptions/claude-mark.tsx` | [Simple Icons](https://simpleicons.org) | CC0 1.0 |
| MCP's mark | `plugins/mcp-servers/mcp-icon.tsx` | [Simple Icons](https://simpleicons.org) | CC0 1.0; the mark is the Model Context Protocol's |
| Executor's logo | `plugins/mcp-servers/executor-mark.tsx` | [Executor](https://github.com/RhysSullivan/executor) | MIT; the logo is Executor's |
| GitHub's mark | `plugins/jalco-roam-git/github-mark.tsx` | [Simple Icons](https://simpleicons.org) | CC0 1.0; the mark is GitHub's |
| Makers' logos | `plugins/pierre-theme/provider-logos.ts` | [models.dev](https://github.com/sst/models.dev) | MIT, text in the file; the marks are their owners' |

## Ideas followed

- **Ask** ports the idea and the tool's shape of [rpiv-ask-user-question](https://github.com/juicesharp/rpiv-mono/tree/main/packages/rpiv-ask-user-question)
  by juicesharp (MIT; no code of it is here), and Pi's own `ctx.ui` prompts.
- **The usage page** follows [T3 Code](https://github.com/pingdotgg/t3code)'s (MIT). No code of it is here.
- **The composer and transcript** follow [T3 Code](https://t3.codes); the palette is the Pierre Dark one of my Rex terminal.
- **Hide secrets** follows the idea of pi-cloak, an extension for pi that covers secrets in files it reads. No code of it is here.
- **Home page** follows the layout and idea of [Tenpi Pick Up](https://github.com/moeghashim/tenpi) by Moe Ghashim (MIT). No code of it is here.
- **Motion, hover and surfaces** follow [Emil Kowalski](https://emilkowal.ski)'s design engineering skills.
- **Command** is my own `rex-linear` terminal command center, for Pi Roam. Its worktrees are laid out as Rex's own; no code of it is here.

## Beside these

I also run [Device Link](https://github.com/rolandkakonyi/pi-roam-device-link) and
[Inline images](https://github.com/rolandkakonyi/pi-roam-inline-image) by Roland Kakonyi, as they are. Neither is in this
repository.

Pi Roam is [Earendil](https://earendil.com)'s. This isn't an official project of theirs, nor of anyone named here.
