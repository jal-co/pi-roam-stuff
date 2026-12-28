---
name: pi-roam-primitives
description: Draw a Pi Roam plugin's buttons, fields, dialogs, menus, lists and messages with the shared Primitives plugin, style them from a theme, or add a part. Use when writing or reviewing plugin interface code or a Pi Roam theme, or when moving a plugin off its own components.
---

# Pi Roam Primitives

<overview>
`jalco.primitives` runs the parts every plugin draws with. It decides how they behave, the person's theme decides how they look, and a plugin decides what is on the screen and where. A plugin that styles a part itself breaks that: the theme can no longer reach it. `primitives.web.ts` is the full list of parts and props, with a comment on each. Read it before you write one from memory.
</overview>

<workflow>

## 1. Connect the plugin

1. Put `jalco.primitives` in `requires` in `plugin.json`. The parts draw nothing without it.
2. Get `primitives.web.ts`. In `pi-roam-stuff`, add the plugin to that file's line in `shared/copy.mjs` and run `node shared/copy.mjs`. Elsewhere, copy it from [plugins/primitives](../../plugins/primitives) unchanged: it only names the parts, so the code stays in one plugin.
3. In `pi-roam-stuff`, also add the plugin's scope to `DRAWN` in `ui/build.mjs`, put `data-ui="<scope>"` on its outermost element, import `./drawn/layout.css`, and run `npm run build` in `ui/` after each new class or icon.

Primitives MUST be installed before the plugins that require it, or they don't load.

## 2. Pick the part

Take the first row that fits:

| The person | Part |
| --- | --- |
| does something | `Button`. One `primary` in a view, `danger` for what can't be undone |
| fills something in | `Field` around `Input`, `Textarea`, `Select`, `Checkbox`, `Switch` or `Radio` |
| flips something that takes effect at once | `Switch`. If it waits for a Save, `Checkbox` |
| picks one of a few | `Radio` when all should be in sight, else `Select` |
| picks one of many | `Command` in a `Popover` |
| picks something to do | `Menu` |
| must answer before going on | `Dialog` |
| reads or changes something beside its button | `Popover` |
| moves between views of one thing | `Tabs` |
| is asked something by an agent | `Request` in its card, with `Request.Quote` for the command or report it is about |
| sees figures, an account or a list set apart | `Card`. With `flush` for rows that touch its edge |
| follows what is done and what is next | `Steps` |
| looks through a list | `Item`, or `Rail` in Pi Roam's sidebar |
| needs the name of an icon | `aria-label` on the `Button`. `Tooltip` may repeat it, but touch never shows one |

And for a state:

| It is | Part |
| --- | --- |
| a first read under way | `Loading` in words, or `Skeleton` where the shape is known |
| a refresh under way | `Spinner` in its button, with the last data still there |
| empty | `Empty` |
| failed | `ErrorLine`, next to what failed |
| something to know before going on | `Alert` |
| a short state or a count | `Badge` with a `tone` |

## 3. Draw with it

```tsx
<Dialog.Root busy={saving} onClose={onClose}>
	<Dialog.Content closeLabel="Close" data-ui="yours">
		<Dialog.Header>
			<Dialog.Title>Rename the map</Dialog.Title>
		</Dialog.Header>
		<Dialog.Body>
			<Field.Root invalid={error !== undefined}>
				<Field.Label>Name</Field.Label>
				<Input value={name} onChange={(event) => setName(event.target.value)} />
				<Field.Error>{error}</Field.Error>
			</Field.Root>
		</Dialog.Body>
		<Dialog.Footer>
			<Button onClick={onClose} variant="outline">Cancel</Button>
			<Button disabled={saving} onClick={save}>Rename</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
```

- A `className` on a part MUST only place it: width, margin, grid, order. Colour, corners, type, padding and height belong to the theme. A class wins over every theme, so one `rounded-full` stays round in all of them.
- When a part looks wrong, change a prop first (`variant`, `size`, `tone`), then the theme. If neither fits, the part is missing something: step 5.
- Mount a `Dialog` to open it and unmount it in `onClose`. It has no `open`, so its state starts fresh each time.
- MUST NOT add an `id`, `htmlFor` or `aria-describedby` inside a `Field`, or `useSheet`, `usePopup`, a portal or a focus trap around an overlay. The parts do these, and a second one fights the first.
- What floats is drawn at the end of the page. Put `data-ui="<scope>"` on each floating `Content` whose children use your layout classes, or the classes don't reach them.
- Nothing merges classes. Of two that clash, pass only one: `cn(wide ? "w-80" : "w-40")`, never `cn("w-40", wide && "w-80")`.

## 4. Style it from a theme

For a new theme, read `jalco.primitives:themes` with the `pi__docs__tools` tools first, or [the file](../../plugins/primitives/docs/themes.md). It has a whole theme to copy, light and dark, contrast and phones.

```css
@layer primitives.base, primitives.theme;

@layer primitives.theme {
	[data-primitive="button"][data-variant="primary"] {
		border-radius: 99px;
	}
}
```

- If the theme only changes colours, fonts or corners everywhere, set Pi Roam's `--semantic-*` tokens and stop here. The plain look is made of them.
- Find a part by `data-primitive` and by what it says of itself: `data-variant`, `data-size`, `data-tone`, `data-state`, `data-disabled`, `data-highlighted`. MUST NOT use a plugin's classes or `data-ui`, because then only that plugin changes.
- Write a line height as a ratio (`calc(1.25 / 0.875)`), not a length. Smaller text inside a part inherits a length and its rows grow.
- Leave where a dialog or a menu stands alone. Targets stay 44 px by touch whatever size you set.
- `plugins/pierre-theme/primitives.ts` styles every part. Copy from it.

## 5. Add or change a part

Add one only when two plugins need the same behaviour. One plugin's need stays in that plugin.

1. Name it in `shared/primitives.web.ts` with a one-line comment, then run `node shared/copy.mjs`.
2. Build it in `plugins/primitives`, with a plain look made of `--semantic-*` tokens in `@layer primitives.base`.
3. Add a test in `plugins/primitives/test`: the keyboard, Back and focus if it floats, and 44 px by touch.
4. Give it Pierre Dark's look in `plugins/pierre-theme/primitives.ts`.
5. Show it in `plugins/primitives/gallery-parts.tsx`. A test fails while a name the plain look styles is missing there.

A name and its attributes are a promise, because plugins keep their copy of the file and themes select by them. You may add a prop. A part whose meaning changes MUST get a new name, and the old one stays until nothing uses it.

## 6. Check it

1. For a theme or a new part, open the gallery (`/?app=jalco.primitives.gallery`). Its end lists each text that is too faint, in light and in dark.
2. Look at it with the theme and without one, at 1280 and 390 wide. Without a theme it is plain but whole. A gap there means the plugin leaned on the theme.
3. Search the plugin for `bg-`, `rounded`, `text-sm`, `font-`, `h-` and `p-` on a part, and `border` or `rounded` around a box of your own, which is a `Card`. Remove each that isn't there for layout alone.
4. In tests, find parts by role or by `[data-primitive="…"]`. On a phone Pi Roam's sidebar is a `role="dialog"` too, so use `[data-primitive="dialog-content"]`.

</workflow>
