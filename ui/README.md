# The kit

shadcn/ui in Pi Roam's colours, for every plugin here. The components run once, in the [`jalco.kit`](../plugins/kit) plugin, and
`npm run build` gives each plugin a `kit/` that names the ones it imports. A plugin not in `SHARING` in `build.mjs` gets a copy.
`npm run build -- <scope> <folder>` builds it into one plugin that lives elsewhere; `<scope>` is its `data-ui`.

`src/components/ui` is shadcn's own code. These are made here, in `src/components` and `src/lib`:

| Part | Use it for |
| --- | --- |
| `Modal` | A dialog shown while it is mounted. Back closes it, and the focus goes back to what opened it |
| `Menu` | A dropdown menu. It closes on Back and keeps keys from the page under it |
| `Popup` | A popover, with the same care |
| `Loading` | A first read under way, in words. For a refresh, keep the last data and turn the refresh button |
| `ErrorLine` | What failed, under the control it failed for |
| `useNow` | The time for "2m ago", again each minute |
| `portalRoot` | Where overlays are drawn, so that the kit's styles reach them |

A menu or popover the plugin opens itself takes its open state from Pi Roam's `usePopup` instead.

Code that isn't drawn with the kit and is in several plugins is in [`shared/`](../shared).
