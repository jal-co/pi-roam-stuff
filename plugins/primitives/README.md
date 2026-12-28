# Primitives

Buttons, dialogs, menus and tabs that behave right inside Pi Roam. A plugin says what is in them, and the person's theme says
how they look. Without a theme for them they look like Pi Roam.

| Part     | What it takes care of                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| `Button` | Five variants, two sizes, and 44 px by touch                                                                       |
| `Dialog` | Back closes it and keeps the page. Tab stays inside. The focus returns to what opened it, a menu's button included |
| `Menu`   | Back closes it. Arrows and typed letters move through it, and its keys don't reach the page                        |
| `Tabs`   | Arrows move through them, past the ones that are off                                                               |

It is a trial with one user, [System Map](../systemmap), and one theme, [Pierre Dark](../pierre-theme).

## In a plugin

1. Copy [`primitives.web.ts`](primitives.web.ts) into your plugin and add `jalco.primitives` to `requires` in its
   `plugin.json`. In this repository, add the plugin to that file's line in `shared/copy.mjs` instead of copying it by hand.
2. Draw with it. A `className` is for your layout, such as a width. Leave colours, corners and type to the theme.

```tsx
import { Button, Dialog } from "./primitives.web.ts";

export function Rename({ onClose, onSave }: { readonly onClose: () => void; readonly onSave: () => void }) {
	return (
		<Dialog.Root onClose={onClose}>
			<Dialog.Portal>
				<Dialog.Overlay />
				<Dialog.Content>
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
			</Dialog.Portal>
		</Dialog.Root>
	);
}
```

## In a theme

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
[`primitives.css`](primitives.css) is that look, and [`../pierre-theme/primitives.ts`](../pierre-theme/primitives.ts) a whole
other one.

## Changes

The names in `primitives.web.ts` are the promise, to plugins and to themes. A prop may be added at any time. A part that changes its meaning gets a new
name (`dialog-root-2`), and the old one stays until no plugin uses it, because a plugin keeps its copy of the file until its
author updates it.

While this plugin is off or missing, its parts draw nothing.

## Under it

[Radix Primitives](https://www.radix-ui.com/primitives) (MIT), bundled in `radix.js`. `npm run build` in `ui/` makes it.
