# Components

The shadcn/ui components of [`ui/`](../../ui), running as one plugin that others draw with. They read their colours, fonts and
sizes from Pi Roam's theme, so Pierre Dark or any other theme reaches them all.

It shows nothing of its own. Every plugin here that draws something needs it, except [Subscriptions](../subscriptions), which
still carries a copy.

## Install

Before the plugins that require it:

```sh
pi-roam plugin install "$PWD/plugins/kit"
```

Turned off, those plugins stay on but lose every part drawn with it. Pi Roam asks before that.

## Move a plugin to it

1. Add its scope to `SHARING` in `ui/build.mjs`, and `jalco.kit` to `requires` in its `plugin.json`.
2. Remove its `import "./kit/kit.css"` and write `data-ui="kit"` where it had its own scope.
3. Run `npm run build` in `ui/`. Its `kit/kit.js` now only names the components, and its classes are in this plugin's sheet.

Only plugins of this repository can move: the sheet holds the classes the build finds in them.
