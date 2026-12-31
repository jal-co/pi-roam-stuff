# Writing a theme

A theme is a plugin that gives Pi Roam and the plugins in it one look. This guide has a small theme you can copy, what a theme may set, light and dark, contrast, phones, and how to check it, with Pierre Dark as the larger example.

## The two things a theme sets

| Set                                          | It reaches                                                                    | Use it for                                    |
| -------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------- |
| Pi Roam's `--semantic-*` tokens              | Pi's own pages, every plugin that uses them, and the plain look of every part | colours, fonts, corners, shadows              |
| the parts of Primitives, by `data-primitive` | every plugin that draws with Primitives                                       | the shape of a button, a field, a menu, a row |

Start with the tokens. They get you most of the way, and they are the only thing that reaches Pi's own pages. Style parts only when a colour, a font or a corner can't say what you mean.

## A whole theme

Three files in a folder of their own.

`plugin.json`:

```json
{
	"name": "acme.moss",
	"version": "0.1.0",
	"title": "Moss",
	"description": "Green buttons and round corners, in light and dark."
}
```

`sheet.ts`:

```ts
const light = `
	--semantic-color-background-fill-primary: #2f6b3a;
	--semantic-color-background-fill-primary-hover: #275a31;
	--semantic-color-background-fill-primary-active: #1f4927;
	--semantic-color-text-on-primary-fill: #ffffff;
	--semantic-color-text-link: #2f6b3a;`;

const dark = `
	--semantic-color-background-fill-primary: #8fd19e;
	--semantic-color-background-fill-primary-hover: #a5dcb1;
	--semantic-color-background-fill-primary-active: #7ac48b;
	--semantic-color-text-on-primary-fill: #0d1f11;
	--semantic-color-background-fill-primary-negative: #f0a19b;
	--semantic-color-background-fill-primary-negative-hover: #f5b8b3;
	--semantic-color-background-fill-primary-negative-active: #e88a83;
	--semantic-color-text-link: #8fd19e;`;

export const sheet = `
:root { ${light}
	--semantic-dimension-radius-small: 8px;
}
:root[data-color-scheme="dark"] { ${dark} }
@media (prefers-color-scheme: dark) {
	:root:not([data-color-scheme]) { ${dark} }
}

@layer primitives.base, primitives.theme;
@layer primitives.theme {
	[data-primitive="button"] {
		border-radius: 99px;
	}
}`;
```

`server.ts`:

```ts
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { sheet } from "./sheet.ts";

const script = `(() => {
	const theme = new CSSStyleSheet();
	theme.replaceSync(${JSON.stringify(sheet)});
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, theme];
})();`;

export default defineFacet((_host, self) => {
	self.contribute(PageHeadScripts, { source: script, when: "always" });
});
```

Install the folder with `pi-roam plugin install <folder>` and reload the page. After an edit, press Apply on the Plugins page and reload: the sheet is read once, as the page starts.

It has to be a head script. Pi's page refuses an inline `<style>`, and CSS imported by a plugin's `web.tsx` comes after the first paint, so the page would show Pi's own colours first. A plugin has one `PageHeadScripts` contribution, so put everything into that one.

A theme that only styles needs no `requires`. Without Primitives, its rules for parts match nothing.

## Light and dark

People choose System, Light or Dark under Preferences, Appearance. Pi writes the choice on `<html>`:

| They chose | `<html>` has                | Write                                                                                                |
| ---------- | --------------------------- | ---------------------------------------------------------------------------------------------------- |
| Dark       | `data-color-scheme="dark"`  | `:root[data-color-scheme="dark"]`                                                                    |
| Light      | `data-color-scheme="light"` | `:root`                                                                                              |
| System     | no such attribute           | `:root` for light, and `:root:not([data-color-scheme])` inside `@media (prefers-color-scheme: dark)` |

- Dark needs both of its selectors. With only the first, everyone on System gets half a theme.
- Anything set on `:root` alone also holds in dark, unless Pi's dark tokens or yours set it again. That is right for corners and fonts and wrong for most colours.
- A theme for one scheme is fine. Leave the other as Pi has it, and say so in the title or the description, as Pierre Dark does.
- Don't invert the light colours to get dark ones. In dark, things that float are lighter than what is under them, and shadows hardly show, so a thin light line does their work.

## The tokens

These are the ones that carry a look. Each name follows `--semantic-color-`, `--semantic-font-` and so on. Pi's stylesheet has the rest.

| Tokens                                                                                                                               | They are                                           |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `background-canvas`, `background-surface`                                                                                            | the page, and what lies on it                      |
| `text-primary`, `text-secondary`, `text-link`                                                                                        | words                                              |
| `background-fill-primary`, `text-on-primary-fill`                                                                                    | the main button, and the words on it               |
| `background-fill-secondary`, `text-on-secondary-fill`                                                                                | quiet buttons and chips                            |
| `background-fill-ghost-neutral-hover`                                                                                                | what a row or a bare button gets under the pointer |
| `border-primary`, `border-secondary`, `border-edge`                                                                                  | lines, from strong to faint                        |
| `focus-ring`, `focus-halo`                                                                                                           | where the keyboard is                              |
| `text-`, `border-`, `background-fill-secondary-` and `text-on-secondary-fill-` with `information`, `positive`, `warning`, `negative` | the four tones                                     |
| `text-code-…`, `background-fill-data-viz-…`, `text-message-sender-…`                                                                 | code, charts, and who said what                    |
| `--semantic-font-family-ui`, `-prose`, `-code`                                                                                       | the three typefaces                                |
| `--semantic-dimension-radius-small`, `-medium`, `-large`                                                                             | corners                                            |
| `--semantic-shadow-popup`, `-sticky`                                                                                                 | what floats, and what stays while the page scrolls |

- Set a colour with its partners. A fill has `-hover` and `-active`, and words that stand on it. Change the fill alone and the hover jumps back to Pi's colour.
- `text-on-primary-fill` also stands on the red button, `background-fill-primary-negative`. If you make those words dark, make that red light, as Moss does above.
- Leave `--semantic-number-layer-…`, `--semantic-dimension-breakpoint-…` and `--semantic-dimension-size-…` alone. They decide what covers what, and when a page turns into its phone form.
- Give a font family a system font to fall back on. Ship the font's files in the plugin and name them with `@font-face` in a CSS file that `web.tsx` imports.

## The parts

Open the gallery to see every part with its name: Cmd+K, **Open the Primitives gallery**. Without a theme for them, parts are made of the tokens above.

```css
@layer primitives.base, primitives.theme;

@layer primitives.theme {
	[data-primitive="menu-item"][data-highlighted] {
		background: var(--semantic-color-background-fill-ghost-neutral-hover);
	}
}
```

- Start with that first line, exactly. It puts your layer above the plain look, whichever sheet the browser reads first.
- Stay inside `primitives.theme`. A plugin's own layout has no layer, so it wins over yours. A theme without a layer would push buttons out of place in plugins you never saw.
- Select by `data-primitive` and by what the part says of itself: `data-variant`, `data-size`, `data-tone`, `data-state`, `data-highlighted`, `data-disabled`, `data-invalid`. A plugin's classes and its `data-ui` are its own.
- Use tokens for colours here too, so that one rule serves light and dark.
- Give `card` and `request` one look unless you mean them to differ: people see them side by side in a chat. `request` with `data-docked` stands on the message box, so leave its lower corners square and take the upper ones from `--dock-radius`, which follows the box.
- Set the hover, the open and the pressed look with the resting one. A button takes them from `--fill`, `--fill-hover` and `--fill-active`.
- Write type in `rem` and line height as a ratio, such as `calc(1.25 / 0.875)`. People can make Pi's text bigger, which `px` ignores, and smaller words inside a part inherit a fixed line height and leave gaps.
- Set a dialog body's `padding-inline` and `padding-block-end`, not `padding`. A dialog without a header has its top space there.
- Leave `position`, `inset` and `z-index` of what floats alone. Primitives keeps menus and dialogs inside the window.

## Contrast

| What                                       | At least |
| ------------------------------------------ | -------- |
| words, also grey ones and those on buttons | 4.5 to 1 |
| the focus ring against the page            | 3 to 1   |

The gallery measures this at its end, with the colours your page has now: first the token pairs, then each text drawn in the parts, the lowest named. Look at it in light and in dark. What is turned off may be fainter.

- Words on a coloured button fail most often. White on a bright blue, green or orange is usually too low. Make the fill deeper, or the words dark.
- Grey words have to pass on both `background-canvas` and `background-surface`.
- See-through colours lower the contrast of what they are mixed with. Measure them where they stand.
- Don't let a colour say something alone. A red badge still says "Failed".
- Never remove the focus ring. Change its colour if you like.

## Phones

- You can make parts smaller. By touch, Primitives keeps targets 44 px and the letters in fields 16 px, below which iOS zooms in.
- Put hover looks that only a mouse should get inside `@media (hover: hover)`. By touch a hover stays after the press.
- Look at 390 px wide. Big corners and a wide typeface are what break there first.

## Check it

1. Open the gallery and go through it in Light and in Dark. Use the switch at its top: it is the same as in Preferences.
2. Go to its end. Nothing should say "Too low".
3. Open the dialog and the menu, and go through the page with Tab. You should always see where you are.
4. Set Appearance to System, and turn your device to the other scheme.
5. Narrow the window to a phone's width, or open the gallery on your phone.
6. Look at a chat, the sidebar and Settings. They are Pi's own, and only tokens reach them.
7. Turn the theme off, reload, and look again. What still looks odd isn't yours.

Do this again after an update of Pi Roam. Tokens and parts keep their names, but anything you did to Pi's own pages by other selectors can stop working.

## How Pierre Dark does it

[Pierre Dark](https://github.com/jal-co/pi-roam-stuff/tree/main/plugins/pierre-theme) is a dark theme with its own type and its own look for every part.

| File                      | Has                                          | Take from it                                                       |
| ------------------------- | -------------------------------------------- | ------------------------------------------------------------------ |
| `palette.ts`              | named colours, then the tokens made of them  | the split. `tone()` makes all the tokens of a tone from one colour |
| `primitives.ts`           | every part                                   | the starting point if you want to restyle them all                 |
| `server.ts`               | the head script                              | one script for all its sheets                                      |
| `fonts.css`               | Geist and Geist Mono                         | how to ship fonts                                                  |
| `surfaces.ts`, `craft.ts` | Pi's own pages, by their `data-*` attributes | as little as you can. Nothing promises those attributes stay       |

Three choices worth copying:

- Its colours change only in dark, under both selectors. Light keeps Pi's colours with Pierre's shapes.
- Its focus ring is grey, not blue, so it shows on a blue button too.
- Badges take their colour from the token of their tone and mix the fill from it. Light and dark need one rule.

One not to copy: white on its main button's blue is 3.6 to 1, and its red notices are 3.8. The gallery says so. Measure before you fall for a colour.
