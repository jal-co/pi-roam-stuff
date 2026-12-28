// The parts `jalco.primitives` runs for every plugin: how a button, a dialog, a menu and tabs behave. A plugin that uses
// them has a copy of this file and `jalco.primitives` in its `requires`. While that is off, they draw nothing.
//
// A plugin gives them no look, only its own layout by `className`. They look like Pi Roam, or as the person's theme says.
// A theme finds each part by `data-primitive` (the names below) and writes in `@layer primitives.theme`:
//
//     @layer primitives.base, primitives.theme;
//     @layer primitives.theme { [data-primitive="button"][data-variant="primary"] { border-radius: 99px; } }
//
// What a part tells its styles: `data-state` ("open", "closed", "checked", "unchecked", "active", "inactive"),
// `data-disabled`, `data-highlighted` (a menu's item under the pointer or the keyboard), and `data-side` and `data-align`
// (where a menu stands). A menu's content also has `--menu-trigger-width`, `--menu-available-height` and `--menu-origin`.
import { plugin } from "@earendil-works/pi-roam/v1/web";
import type { ComponentProps, ReactNode } from "react";

const primitives = plugin("jalco.primitives");

/** An element's own props. `asChild` puts the part's behaviour on its one child in place of an element of its own. */
export type PartProps<Tag extends "div" | "button" | "h2" | "p" | "span"> = ComponentProps<Tag> & {
	readonly asChild?: boolean;
};

export type PortalProps = { readonly children: ReactNode };

export type ButtonProps = PartProps<"button"> & {
	/** How much it stands out: `data-variant`. "primary" by default. */
	readonly variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
	/** `data-size`. "medium" by default. */
	readonly size?: "small" | "medium";
	/** Holds an icon alone, so it needs an `aria-label`: `data-icon-only`. */
	readonly iconOnly?: boolean;
};

export const Button = primitives.component<ButtonProps>("button");

export type DialogRootProps = {
	/** Asked to close: Back, Escape, a press outside, or `Dialog.Close`. Stop drawing the dialog then. */
	readonly onClose: () => void;
	/** Escape, a press outside and `Dialog.Close` wait for what is under way. Back can't. */
	readonly busy?: boolean;
	readonly children: ReactNode;
};

/** Open while it is mounted. Back closes it and keeps the page, and the focus goes back to what opened it. */
export const Dialog = {
	Root: primitives.component<DialogRootProps>("dialog-root"),
	Portal: primitives.component<PortalProps>("dialog-portal"),
	Overlay: primitives.component<PartProps<"div">>("dialog-overlay"),
	Content: primitives.component<PartProps<"div">>("dialog-content"),
	Header: primitives.component<PartProps<"div">>("dialog-header"),
	/** Its buttons, the one that goes ahead last. */
	Footer: primitives.component<PartProps<"div">>("dialog-footer"),
	/** The dialog's name: every dialog has one. */
	Title: primitives.component<PartProps<"h2">>("dialog-title"),
	Description: primitives.component<PartProps<"p">>("dialog-description"),
	Close: primitives.component<PartProps<"button">>("dialog-close"),
};

export type MenuRootProps = {
	readonly onOpenChange?: (open: boolean) => void;
	readonly children: ReactNode;
};
export type MenuContentProps = PartProps<"div"> & {
	readonly side?: "top" | "right" | "bottom" | "left";
	readonly align?: "start" | "center" | "end";
	readonly sideOffset?: number;
	/** How near it may come to the window's edge. */
	readonly collisionPadding?: number;
};
export type MenuItemProps = Omit<PartProps<"div">, "onSelect"> & {
	readonly disabled?: boolean;
	/** The menu closes after it, unless the event's default is prevented. */
	readonly onSelect?: (event: Event) => void;
};
export type MenuRadioGroupProps = PartProps<"div"> & {
	readonly value: string;
	readonly onValueChange: (value: string) => void;
};

/** Closes on Back, and keeps keys from the page under it. */
export const Menu = {
	Root: primitives.component<MenuRootProps>("menu-root"),
	Trigger: primitives.component<PartProps<"button">>("menu-trigger"),
	Portal: primitives.component<PortalProps>("menu-portal"),
	Content: primitives.component<MenuContentProps>("menu-content"),
	Item: primitives.component<MenuItemProps>("menu-item"),
	RadioGroup: primitives.component<MenuRadioGroupProps>("menu-radio-group"),
	RadioItem: primitives.component<MenuItemProps & { readonly value: string }>("menu-radio-item"),
	/** Drawn only in the item that is chosen: a check, unless it is given something else. */
	ItemIndicator: primitives.component<PartProps<"span">>("menu-item-indicator"),
	Separator: primitives.component<PartProps<"div">>("menu-separator"),
};

export type TabsRootProps = Omit<PartProps<"div">, "defaultValue" | "dir"> & {
	readonly value: string;
	readonly onValueChange: (value: string) => void;
	/** Whether an arrow key also opens the tab it goes to. "manual" waits for Enter or Space. */
	readonly activationMode?: "automatic" | "manual";
	readonly orientation?: "horizontal" | "vertical";
};

export const Tabs = {
	Root: primitives.component<TabsRootProps>("tabs-root"),
	List: primitives.component<PartProps<"div">>("tabs-list"),
	Trigger: primitives.component<PartProps<"button"> & { readonly value: string }>("tabs-trigger"),
	Content: primitives.component<PartProps<"div"> & { readonly value: string }>("tabs-content"),
};
