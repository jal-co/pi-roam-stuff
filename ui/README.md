# The build

`npm run build` makes three things from here:

- `plugins/primitives/radix.js`, what the shared parts stand on (`src/radix.ts`);
- each plugin's `drawn/`: `layout.css`, the Tailwind classes its files use (`src/layout.css`), and `icons.js`, the Lucide icons
  it imports from there. `DRAWN` in `build.mjs` lists the plugins;
- [`plugins/kit`](../plugins/kit), shadcn/ui as the plugins here were drawn with before [Primitives](../plugins/primitives). None
  needs it any more. `npm run build -- <scope> <folder>` still builds a copy of it into a plugin that lives elsewhere.

## The older kit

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
