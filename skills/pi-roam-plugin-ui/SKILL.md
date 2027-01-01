---
name: pi-roam-plugin-ui
description: Decide where a Pi Roam plugin's interface lives, which control it uses and how it behaves on Back, focus, loading and send. Use when building, changing or reviewing what a Pi Roam plugin draws.
---

# Pi Roam plugin UI

<overview>
A plugin draws inside someone else's page: Pi Roam owns the history, focus, text selection and theme. Most plugin UI bugs come from code that is correct on a page of its own and wrong there. Walk the steps in order. The repository's own instructions win, a UI kit it already has included.
</overview>

<workflow>

## 1. Choose where it lives

Name the task in one sentence, then take the first match:

| The person | Put it in |
| --- | --- |
| works on it beside a chat | a session side pane (`sidePart`) |
| comes back to it, shares it or gives it a name | a thing in a workspace |
| sets it once for themselves | a preference |
| glances at it while doing something else | a line in the rail or under the composer, which opens one of the above |

Opening a view MUST NOT run a command, start a process or change the object. People open panes to look, and Pi mounts them again after a reload.

## 2. Choose the control

1. The plugin can require `jalco.primitives`: draw with it. The `pi-roam-primitives` skill says which part and how. Its `Dialog`, `Menu` and `Popover` already do step 3, and the person's theme styles them. Every plugin in `pi-roam-stuff` does this.
2. It has to work alone, or its repository has other parts: use those parts, else what `@earendil-works/pi-roam/v1/web` exports (`TitleRow`, `RowList` and its rows, `SearchField`, `ConfirmPopover`, `ErrorLine`, `NotAvailable`), then `@earendil-works/elanor-react`.
3. Neither fits: write it inside the plugin. Two looks in one pane are worse than either one, so match what stands around it. Extract it when a second plugin needs the same behaviour, and move both in that change. Looking alike is no reason to share.

Leave out a heading that repeats the pane's tab.

## 3. Wire it to the page

The first two rows are done for you by Primitives. MUST NOT do them again around its parts.

| It has | It MUST | Because |
| --- | --- | --- |
| a dialog or sheet | open and close through `useSheet` | Back then closes the dialog. Without it, Back leaves the page and drops what was typed |
| a menu or popover | use Pi's `Menu` and `Popover`, or take its open state from `usePopup` | it closes when the page moves, and keys stop reaching the view under it |
| a shortcut | be a `command` with `useCommand`, not a listener on `window` | people can find and rebind it, and it stays quiet under an overlay |
| words worth copying | set `user-select: text` and `-webkit-user-select: text` on them | Pi turns selection off for the whole page |
| one region worth copying whole | also mark it `data-selectable` | Cmd+A then takes that region. The attribute alone makes nothing selectable |
| an icon button | have a translated `aria-label` | its tooltip never shows on touch |

A dialog opened from a menu's action MUST open after that menu closed (`setTimeout`). On a phone the menu is a sheet, and a sheet that closes takes every sheet above it along.

When a dialog closes, focus goes back to what opened it. Base UI does this only for a dialog with its own trigger. After an action removes the row that had focus, move focus to the next row, or to the heading when none is left.

## 4. Draw every state

- Loading, empty, refused and failed MUST look different. "Nothing here" during a load is a lie the person acts on.
- Keep the last data on screen during a refresh, and say when it was read once it can be stale.
- A missing sample is a gap in a chart, never a zero.
- An unsaved draft stays apart from what is saved, and outlives a failed send, a theme change and someone else's save. Check the revision before you overwrite.

## 5. Before anything leaves the pane

Show exactly what will be sent and to whom, and freeze it while live values change. Sending needs a press of its own.

## 6. Check it

Colours and spacing come from `--semantic-*` tokens. Look at a narrow and a wide pane, in light and dark. Then, with a draft typed: press Back, press Escape, and change the theme. Focus is back where it was, and the draft survives the theme change.

</workflow>

<sources>
Adapted from [Designing Pi Roam plugins](https://rcarmo.github.io/pi-roam-plugins/design/) by Rui Carmo ([rcarmo/pi-roam-plugins](https://github.com/rcarmo/pi-roam-plugins), MIT), and checked against Pi Roam 1.11.0. Step 3 differs from it: `data-selectable` only scopes Cmd+A, and dialogs need `useSheet`. When this file and the installed Pi Roam disagree, the installed docs win: read `page.md` and `ui-extension-points.md` with the `pi__docs__tools` tools. The page's icon, font and catalogue rules are for that project's website and are left out.
</sources>
