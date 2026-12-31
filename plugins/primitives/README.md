# Primitives

The parts a plugin's interface is made of, behaving right inside Pi Roam. A plugin says what is in them, and the person's
theme says how they look. Without a theme for them they look like Pi Roam.

![The gallery of parts, with buttons and fields](screenshot.webp)

| Parts                                                                                | What they take care of                                                                                             |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `Button`                                                                             | Six variants, three sizes, and 44 px by touch                                                                      |
| `Field`, `Input`, `Textarea`, `InputGroup`, `Checkbox`, `Switch`, `Radio`, `Select`  | A `Field` ties its label, description and error to its control. No `id` to write. Fields don't make iOS zoom       |
| `Dialog`                                                                             | Back closes it and keeps the page. Tab stays inside. The focus returns to what opened it, a menu's button included |
| `Menu`, `Popover`                                                                    | Back closes them, also when the plugin holds them open. Their keys don't reach the page                            |
| `Tooltip`, `HoverCard`                                                               | A word or a closer look on hover and focus. Touch never shows them                                                 |
| `Tabs`, `Collapsible`, `Command`                                                     | Arrows and typing move through them                                                                                |
| `Card`, `Steps`                                                                      | A box around what belongs together, and what is done, under way and still to do                                     |
| `Request`                                                                            | What an agent asks: in the chat, or standing on the message box. What it is about scrolls when it is long           |
| `Item`, `Rail`                                                                       | Rows of a list, and rows of Pi Roam's sidebar                                                                      |
| `Badge`, `Alert`, `ErrorLine`, `Empty`, `Loading`, `Spinner`, `Skeleton`, `Progress` | What state something is in, read out where it matters                                                              |
| `Separator`, `Kbd`                                                                   | A line, and a key                                                                                                  |

Every plugin of this repository draws with it, and [Pierre Dark](../pierre-theme) is a theme for it.

**The gallery** shows them all in the theme you have on, with the name of each and how well its colours read: Cmd+K, **Open the
Primitives gallery**.

## In a plugin

1. Copy [`primitives.web.ts`](primitives.web.ts) into your plugin and add `jalco.primitives` to `requires` in its
   `plugin.json`. In this repository, add the plugin to that file's line in `shared/copy.mjs` instead of copying it by hand.
2. Draw with it. A `className` is for your layout, such as a width. Leave colours, corners and type to the theme.

```tsx
import { Button, Dialog } from "./primitives.web.ts";

export function Rename({ onClose, onSave }: { readonly onClose: () => void; readonly onSave: () => void }) {
	return (
		<Dialog.Root onClose={onClose}>
			<Dialog.Content closeLabel="Close">
				<Dialog.Header>
					<Dialog.Title>Rename the map?</Dialog.Title>
					<Dialog.Description>Everyone sees the new name.</Dialog.Description>
				</Dialog.Header>
				<Dialog.Footer>
					<Button onClick={onClose} variant="outline">
						Cancel
					</Button>
					<Button onClick={onSave}>Rename</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	);
}
```

What floats is drawn at the end of the page, outside your own elements. Styles that reach only your part of the page need
their mark on it: `<Dialog.Content data-ui="yours">`.

## In a theme

[Writing a theme](docs/themes.md) is the whole guide, with a theme to copy. In short:

Every part has its name in `data-primitive`. `primitives.web.ts` lists the names, and the attributes and variables they carry.

```css
@layer primitives.base, primitives.theme;

@layer primitives.theme {
	[data-primitive="button"][data-variant="primary"] {
		border-radius: 99px;
	}
}
```

A theme that only changes Pi Roam's `--semantic-*` tokens needs none of this: the plain look is made of them.
[`primitives.css`](primitives.css), [`fields.css`](fields.css), [`cards.css`](cards.css) and [`display.css`](display.css) are that look, and [`../pierre-theme/primitives.ts`](../pierre-theme/primitives.ts) a whole
other one.

## Changes

The names in `primitives.web.ts` are the promise, to plugins and to themes. A prop may be added at any time. A part that changes its meaning gets a new
name (`dialog-root-2`), and the old one stays until no plugin uses it, because a plugin keeps its copy of the file until its
author updates it.

While this plugin is off or missing, its parts draw nothing.

## Under it

[Radix Primitives](https://www.radix-ui.com/primitives) and [cmdk](https://cmdk.paco.me) (both MIT), bundled in `radix.js`. `npm run build` in `ui/` makes it.
