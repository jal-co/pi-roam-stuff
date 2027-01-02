---
name: pi-roam-plugin-architecture
description: Decide how a Pi Roam plugin is built, from its files and facets to stored data, shared code, agent tools, prompt text and its links to other plugins. Use when starting, splitting, reviewing or restructuring one. For what it draws, use pi-roam-plugin-ui and pi-roam-primitives.
---

# Pi Roam plugin architecture

<overview>
A plugin runs in three places at once: the server, the browser and each session's worker. Pi Roam rebuilds and swaps it while people use it, and any other plugin may be missing. Most architecture bugs come from forgetting one of those three facts. Walk the steps in order. The repository's own instructions win, then the installed Pi Roam's docs, then this file.
</overview>

<workflow>

## 1. Pick what owns the data

Name each thing the plugin keeps, then take the first match:

| It is | Keep it in |
| --- | --- |
| one person's setting | a `preference` |
| one value per thing, such as a count or a switch | a `thingValue` |
| text several people or agents edit | the plugin's `text`, with `useCollabText` on the page |
| rows you list, order, filter or grow | a `table` behind one `local` store |
| a secret | Pi Roam's secrets, or server memory. Never a table, a log or the page |
| a draft, a fold, a filter or a chosen tab | a `pageSlot`, for that person and browser |
| something the page can work out again | nowhere |

- Each datum has one owner, and only the owner writes it.
- MUST NOT put a growing list in a single value. Every change rewrites it whole, wakes every reader, and each new field needs a migration of everything.
- A method changes only the part it names. If callers write back a whole list, the later one silently undoes the earlier one.
- A transaction's queries (`tx.page`) see the state before it, while `tx.get` shows its own writes. Write in one `self.tx`, then count or list in the next.
- Rows keyed by a session or a person MUST be deleted in a `SessionRemoved` or `PersonsRemoved` step. Nothing else removes them, so a deleted chat would live on in your table. An archived session keeps its rows, because it can come back.
- After the first release, a changed stored shape needs a new `version`, a `migrate` and a test that opens the old store. A plugin's name and its kinds' names are stored too: renaming one leaves its data behind.

## 2. Lay out the files

| File | Holds | Seen by |
| --- | --- | --- |
| `plugin.ts` | the one `plugin("<name>")`, equal to `plugin.json`'s `name` | every facet |
| `contract.ts` | kinds, remotes and schemas other plugins may use. Data only | every facet |
| `contract.<facet>.ts` | component tokens, registries and helpers for one facet | that facet |
| `own.ts`, `own.<facet>.ts` | what only this plugin's files share | itself |
| `server.ts`, `worker.ts`, `web.tsx` | registrations and little else | one facet |
| `messages.ts` | every text a person reads | every facet |
| `primitives.web.ts` | the names of the shared parts, a copy nobody edits | the page |

- A build bundles all that its imports reach. Server code reached from `contract.ts` ends up in the browser, or fails the build.
- Give each concept its own file. When a facet file holds logic as well as registrations, move the logic out first, then change it.
- Code from the page or a worker is an untrusted request. Check access on the server, through ticks or `admission`, never by hiding a button.

## 3. Connect to other plugins

Take the first that fits:

1. Pi Roam offers the place (`CodingRailSections`, `sidePart`, `composerPart`, `PiSettings`, …): add to its registry. `ui-extension-points.md` lists them all.
2. Pi Roam draws the part as a token: replace it with `componentOf(Token, Mine, { replaces: true })`. One replacement wins, so take this only for a plugin whose job is that part.
3. Two plugins meet: the owner declares a component token, a registry or a contract, and the other uses it. Both sides MUST work with the other one missing. On the server, reach it with `ctx.get(Type, params, { readyTimeout: 3_000 })`: otherwise the call waits up to a minute for a plugin that isn't there.
4. None of these exists: read Pi Roam's page by its `data-*` attributes, in one file, with a comment naming the missing extension point. Observe the smallest element that works and look again at each Pi Roam update.

MUST NOT pass data between plugins through DOM attributes, `window` or a storage key. Nothing types it or tells you when the other side changes it. Each plugin gets its own copy of an imported file, so a plain `createContext` or a module variable is never shared either.

**Controls come from the Primitives plugin.** Three layers draw a page, and each owns one thing: `jalco.primitives` how a part behaves, the person's theme how it looks, your plugin what is there and where. So a plugin has `jalco.primitives` in `requires`, a copy of `primitives.web.ts`, and no buttons, dialogs or menus of its own. A component library bundled into a plugin is what this replaces: no theme reaches it, and each copy ages alone. The `pi-roam-primitives` skill has the wiring.

List in `requires` only a plugin whose running code yours can't work without. A type import or a contribution to a registry is not a requirement: listing it makes people turn on plugins they don't need.

## 4. Follow the patterns

The UI skill says how these look. This is what the code under them needs.

**Where the work lives sets the parts.** Decide it before writing a contract, because each brings its own access and lifetime:

| Pattern | Parts |
| --- | --- |
| work beside a chat | a `sidePart` that reads something else. The pane owns no data, so closing it loses none |
| an object people come back to | a kind with ticks, its page through `thingPage` |
| a personal default | a `preference`. Never a kind only so that a setting has a home |

**Opening is reading.** A mount or a reload MUST NOT start a command, a shell or a write. Reads and holds are fine. Pi mounts panes again after a reload, so an effect that writes writes again.

**Work a person started belongs to the server.** One press is one method call with a request id, and the server does the steps after it. A chain of effects in the page stops halfway when the tab closes, and leaves a chat without its message.

**A draft and the saved value are two values.**

- Keep the draft in a page slot with the revision it started from. `useState` loses it when the pane unmounts. Words a person typed are `stored` with `evict: "last"`, so a full browser storage drops them last.
- The save method takes that revision and refuses an older one. The page then shows the conflict and keeps the draft.
- Clear a draft only after the save or send worked, and only if it hasn't changed since.
- Text people type in together has no draft: use the plugin's `text` with `useCollabText`.

**A read answers what it knows.** Loading, empty, refused and failed come from the hold's `kind` or the method's own answer. MUST NOT turn a refusal or an error into `[]` on the server: the page can't tell them apart afterwards. A reading that can be stale carries the time it was taken. A missing sample is `null`, never `0`.

**Sending to an agent is a snapshot with two permissions.**

1. Freeze what will be sent when the preview opens. Live values and the current selection may go on changing under it.
2. The server checks Read on the source and `send` on the conversation, apart from each other, and that the source is one this chat may have.
3. The payload names its recipient, the source and its revision, and carries a request id, so a retry sends nothing twice.
4. Offer the two effects as two actions: a follow-up starts a turn, a chat message to people does not, though the agent hears it with the next input. In 1.12 that is `submit`'s `whenBusy: "followUp"` and `to: "people"`.

## 5. Share code

1. Primitives or Pi Roam has it: use that directly. Don't wrap it to rename it.
2. One plugin needs it: keep it there.
3. A second plugin needs the same behaviour: move the smallest common part to `shared/`, with its styles, and change both plugins in the same commit. Looking alike is not the same behaviour. If it is a control, it becomes a part of [Primitives](https://github.com/jal-co/pi-roam-primitives) instead.

Labels, permissions, navigation and actions stay in the plugin. MUST NOT import a sibling plugin's files.

How a plugin reaches `shared/` depends on how it is installed. If the whole repository is one plugin source, use a relative import. If each folder is a source of its own, that path is outside the root and the build fails: copy the file with a script whose check fails when a copy differs. A token's declaration used by two plugins is shared code too.

## 6. Give agents tools

- Tools that act on a thing belong to its kind (`thingTools`). Any other set is an agent tools kind (`toolSwitches`, `serveToolSwitches`, `switchedTools`, `switchesPage`), so a place can switch each one off. MUST NOT hand them out from an always-installed `HarnessPlugins` extension: only turning off the whole plugin removes them. Hooks and fixed prompt text are what that is for.
- A read says `replay: "safe"`. A write keeps the default, or a restart runs it twice.
- Check access when the tool runs. What was granted when it was offered may be gone.
- A tool that asks for something to happen on someone's screen answers `requested: true`, never `closed` or `done`. The worker can't see any browser.
- When an agent can open a pane, it can ask to close it: match the exact session, part and route, leave a tab with an unsaved draft open, and never delete what the tab showed.
- Write `docs/agent-guide.md` when the plugin has tools: a `# Title`, one paragraph, the safe order of steps, and what only a person can do. Agents find it with the docs tools and read it when they need it, so it costs no prompt.

## 7. Keep the prompt stable

Providers cache a prompt from its start, so one changed word near the top makes every later token cost full price. Tool descriptions and sections MUST change only when their meaning does: no clock, count, revision or status. Put changing facts in a tool's answer or a new conversation entry.

## 8. Survive an apply

After an apply the old code must be unreachable. A single forgotten listener keeps the whole old bundle alive, and running.

- Page: every listener, observer and timer starts in an effect and stops in its cleanup.
- Server and worker: open them with `self.open(start, stop)`, or stop them at the `ctx`'s abort.
- Nothing starts at a module's top level.
- Several panes reading the same report share one read, keyed by the admitted client plus scope and revision. Prefer a live hold where the server already keeps the value.

## 9. Prove it

| Test | Shows |
| --- | --- |
| `kindServer` or `testServer` | access, migrations, and rows gone with their session |
| `testHarness` | a tool as the model calls it, and an unchanged prompt from turn to turn |
| `componentPage`, in a `.test.tsx` | the page in a real browser |
| `hotSwapProbe` | nothing old left after an apply |

Try what crosses a boundary: access refused, the wrong session, the same press twice, a save over someone else's, the tab closed halfway, an answer that comes late, the other plugin missing. After a Pi Roam update, check that the tests ran at all. A test file whose import is gone passes nothing and says little.

</workflow>

<reviewing>
For an existing plugin, go through the steps as questions and give each finding its file and what goes wrong for a person because of it. Rank them: data that leaks or gets lost, then things that break at a Pi Roam update, then upkeep. A difference with no consequence is not a finding. Report before rewriting.
</reviewing>

<sources>
Follows the architecture of [rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins) by Rui Carmo (MIT): its `AGENTS.md`, `shared/README.md`, `PANE-CAPABILITIES.md`, `DESIGN.md` and [design page, its patterns included](https://rcarmo.github.io/pi-roam-plugins/design/), checked against Pi Roam 1.12.0. Read `plugins.md`, `harness.md`, `data.md` and `testing.md` with the `pi__docs__tools` tools when this file and Pi Roam disagree: they win.

Where this differs from his guide, and why:

| His | Here | Why |
| --- | --- | --- |
| tool sets come from `HarnessPlugins` | an agent tools kind | Pi Roam asks for it: a place can't switch the others off |
| `requires` lists every Pi Roam plugin it imports from | only those it can't run without | that is what Pi Roam's switch prompts read it for |
| relative imports of `shared/` | also copies with a check | his catalogue installs as one source. Folder plugins don't |
| an agent guide for every plugin | only for one with tools | agents can already read the README |
| one-word folder names | for new plugins with tools | a dash only turns into `_` in tool names, and renaming loses stored data |
| Elanor and Pi's own controls | the Primitives plugin | one theme then styles every plugin. The patterns don't depend on it |
| `"default": "off"` | leave it out | it keeps a catalogue from turning on 20 plugins at once |

Left out as his repository's own: icons, the website and its previews, catalogue and release scripts, Bun, issue triage and profiling captures.
</sources>
