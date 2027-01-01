// The parts `jalco.primitives` runs for every plugin: buttons, fields, dialogs, menus, lists and what else a view needs. A plugin that uses
// them has a copy of this file and `jalco.primitives` in its `requires`. While that is off, they draw nothing.
//
// A plugin gives them no look, only its own layout by `className`. They look like Pi Roam, or as the person's theme says.
// A theme finds each part by `data-primitive` (the names below) and writes in `@layer primitives.theme`:
//
//     @layer primitives.base, primitives.theme;
//     @layer primitives.theme { [data-primitive="button"][data-variant="primary"] { border-radius: 99px; } }
//
// What a part tells its styles: its own props (`data-variant`, `data-size`, `data-orientation`), and `data-state` ("open",
// "closed", "checked", "unchecked", "active", "inactive"), `data-disabled`, `data-highlighted` (a menu's item under the
// pointer or the keyboard), `data-side` and `data-align` (where something that floats stands). What floats also has
// `--trigger-width`, `--available-height` and `--origin`.
import { plugin } from "@earendil-works/pi-roam/v1/web";
import type { ComponentProps, ReactNode } from "react";

const primitives = plugin("jalco.primitives");

type Tag =
	| "a"
	| "button"
	| "div"
	| "fieldset"
	| "input"
	| "kbd"
	| "label"
	| "legend"
	| "li"
	| "ol"
	| "p"
	| "pre"
	| "span"
	| "textarea"
	| "ul";

/** An element's own props. `asChild` puts the part on its one child in place of an element of its own. */
export type PartProps<Element extends Tag> = ComponentProps<Element> & { readonly asChild?: boolean };

const part = <Element extends Tag>(name: string) => primitives.component<PartProps<Element>>(name);

/** Open or closed as they are pressed. Give `open` to decide it yourself. Back closes them either way. */
export type PopupRootProps = {
	readonly open?: boolean;
	readonly onOpenChange?: (open: boolean) => void;
	readonly children: ReactNode;
};

export type PlacedProps = PartProps<"div"> & {
	readonly side?: "top" | "right" | "bottom" | "left";
	readonly align?: "start" | "center" | "end";
	readonly sideOffset?: number;
	readonly alignOffset?: number;
	/** How near it may come to the window's edge: 8 by default. */
	readonly collisionPadding?: number;
	/** The focus goes back to what opened it, unless the event's default is prevented. */
	readonly onCloseAutoFocus?: (event: Event) => void;
};

// Buttons

export type ButtonProps = PartProps<"button"> & {
	/** How much it stands out: "primary" by default. */
	readonly variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "link";
	/** "medium" by default. */
	readonly size?: "tiny" | "small" | "medium";
	/** Holds an icon alone, so it needs an `aria-label`: `data-icon-only`. */
	readonly iconOnly?: boolean;
};

export const Button = primitives.component<ButtonProps>("button");

// Fields

export type FieldProps = PartProps<"div"> & {
	/** "horizontal" stands a checkbox or a switch beside its label. "vertical" by default. */
	readonly orientation?: "vertical" | "horizontal";
	/** What was typed can't be used: `data-invalid`, and `aria-invalid` on the control. */
	readonly invalid?: boolean;
};

/** A control with its words. They find each other: no `id`, `htmlFor` or `aria-describedby` to write. */
export const Field = {
	Root: primitives.component<FieldProps>("field"),
	Label: part<"label">("field-label"),
	Description: part<"p">("field-description"),
	/** What is wrong with it, read out when it comes. Draws nothing while empty. */
	Error: part<"p">("field-error"),
	/** Fields under each other. */
	Group: part<"div">("field-group"),
	/** Fields that answer one question, named by a `Legend`. */
	Set: part<"fieldset">("field-set"),
	Legend: part<"legend">("field-legend"),
};

export const Input = primitives.component<ComponentProps<"input">>("input");
/** Grows with its words. */
export const Textarea = primitives.component<ComponentProps<"textarea">>("textarea");

/** An input with an icon, a word or a button inside its frame. */
export const InputGroup = {
	Root: part<"div">("input-group"),
	/** Before the input, or after it with `align="end"`. */
	Addon: primitives.component<PartProps<"div"> & { readonly align?: "start" | "end" }>("input-group-addon"),
};

export type CheckProps = Omit<ComponentProps<"button">, "onChange" | "value"> & {
	readonly checked: boolean;
	readonly onCheckedChange: (checked: boolean) => void;
};

/** A choice that waits for a Save. One that takes effect at once is a `Switch`. */
export const Checkbox = primitives.component<CheckProps>("checkbox");
export const Switch = primitives.component<CheckProps & { readonly size?: "small" | "medium" }>("switch");

export const Radio = {
	Group: primitives.component<
		Omit<PartProps<"div">, "defaultValue" | "dir"> & {
			readonly value: string;
			readonly onValueChange: (value: string) => void;
			readonly disabled?: boolean;
		}
	>("radio-group"),
	Item: primitives.component<Omit<ComponentProps<"button">, "value"> & { readonly value: string }>("radio"),
};

export type SelectProps = Omit<ComponentProps<"button">, "children" | "value"> & {
	/** What is chosen here, for a screen reader. A `Field.Label` does it too. */
	readonly label?: string;
	readonly value: string;
	readonly onValueChange: (value: string) => void;
	readonly options: readonly { readonly value: string; readonly label: string; readonly disabled?: boolean }[];
	/** What stands there while `value` is none of the options. */
	readonly placeholder?: string;
};

/** One choice out of a short list, behind the choice made. A long list is a `Command` in a `Popover`. */
export const Select = primitives.component<SelectProps>("select");

// What opens over the page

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
	/** The dialog, with the `dialog-overlay` behind it. */
	Content: primitives.component<
		PartProps<"div"> & {
			readonly onOpenAutoFocus?: (event: Event) => void;
			/** Puts a cross in its corner that closes it, by this name for a screen reader. */
			readonly closeLabel?: string;
		}
	>("dialog-content"),
	Header: part<"div">("dialog-header"),
	/** The dialog's name: every dialog has one. */
	Title: part<"div">("dialog-title"),
	Description: part<"div">("dialog-description"),
	/** What scrolls when the dialog is taller than the window. */
	Body: part<"div">("dialog-body"),
	/** Its buttons, the one that goes ahead last. */
	Footer: part<"div">("dialog-footer"),
	Close: part<"button">("dialog-close"),
};

export type MenuItemProps = Omit<PartProps<"div">, "onSelect"> & {
	readonly disabled?: boolean;
	/** The menu closes after it, unless the event's default is prevented. */
	readonly onSelect?: (event: Event) => void;
};

/** Things to do, or a choice. It keeps its keys from the page under it. */
export const Menu = {
	/** With `modal={false}` the page under it stays in reach: a press outside also does what it presses. */
	Root: primitives.component<PopupRootProps & { readonly modal?: boolean }>("menu-root"),
	Trigger: part<"button">("menu-trigger"),
	Content: primitives.component<PlacedProps>("menu-content"),
	Item: primitives.component<MenuItemProps & { readonly variant?: "danger" }>("menu-item"),
	CheckboxItem: primitives.component<
		MenuItemProps & { readonly checked: boolean; readonly onCheckedChange: (checked: boolean) => void }
	>("menu-checkbox-item"),
	RadioGroup: primitives.component<
		PartProps<"div"> & { readonly value: string; readonly onValueChange: (value: string) => void }
	>("menu-radio-group"),
	RadioItem: primitives.component<MenuItemProps & { readonly value: string }>("menu-radio-item"),
	Label: part<"div">("menu-label"),
	Separator: part<"div">("menu-separator"),
	/** An item's key, at its end. */
	Shortcut: part<"span">("menu-shortcut"),
	Sub: primitives.component<{ readonly children: ReactNode }>("menu-sub"),
	SubTrigger: primitives.component<PartProps<"div"> & { readonly disabled?: boolean }>("menu-sub-trigger"),
	SubContent: primitives.component<PartProps<"div">>("menu-sub-content"),
};

/** Something to read or fill in, beside what opened it. */
export const Popover = {
	Root: primitives.component<PopupRootProps>("popover-root"),
	Trigger: part<"button">("popover-trigger"),
	/** What it stands beside, when that isn't its trigger. */
	Anchor: part<"div">("popover-anchor"),
	Content: primitives.component<PlacedProps & { readonly onOpenAutoFocus?: (event: Event) => void }>("popover-content"),
	Title: part<"div">("popover-title"),
	Description: part<"p">("popover-description"),
};

/** A name or a key for what is under the pointer or has the focus. Touch never shows it, so it says nothing new. */
export const Tooltip = {
	Root: primitives.component<PopupRootProps>("tooltip-root"),
	Trigger: part<"button">("tooltip-trigger"),
	Content: primitives.component<PlacedProps>("tooltip-content"),
	/** Around several: after the first, the others show at once. */
	Group: primitives.component<{
		/** How long until the first shows, in milliseconds: 500 by default. */
		readonly delay?: number;
		/** False lets go as the pointer leaves the trigger, where the next trigger is close by. */
		readonly hoverable?: boolean;
		readonly children: ReactNode;
	}>("tooltip-group"),
};

/** A closer look at a link. Touch never shows it, so what it says stands behind the link too. */
export const HoverCard = {
	Root: primitives.component<PopupRootProps & { readonly openDelay?: number; readonly closeDelay?: number }>(
		"hover-card-root",
	),
	Trigger: part<"a">("hover-card-trigger"),
	Content: primitives.component<PlacedProps>("hover-card-content"),
};

// What is on the page

export type TabsRootProps = Omit<PartProps<"div">, "defaultValue" | "dir"> & {
	readonly value: string;
	readonly onValueChange: (value: string) => void;
	/** Whether an arrow key also opens the tab it goes to. "manual" waits for Enter or Space. */
	readonly activationMode?: "automatic" | "manual";
	readonly orientation?: "horizontal" | "vertical";
};

export const Tabs = {
	Root: primitives.component<TabsRootProps>("tabs"),
	List: part<"div">("tabs-list"),
	Trigger: primitives.component<PartProps<"button"> & { readonly value: string }>("tabs-trigger"),
	Content: primitives.component<PartProps<"div"> & { readonly value: string }>("tabs-content"),
};

export const Collapsible = {
	Root: primitives.component<
		PartProps<"div"> & {
			readonly open?: boolean;
			readonly defaultOpen?: boolean;
			readonly onOpenChange?: (open: boolean) => void;
			readonly disabled?: boolean;
		}
	>("collapsible"),
	Trigger: part<"button">("collapsible-trigger"),
	Content: part<"div">("collapsible-content"),
};

/** A list to search by typing. */
export const Command = {
	Root: primitives.component<
		Omit<ComponentProps<"div">, "defaultValue" | "onChange"> & {
			readonly label?: string;
			readonly value?: string;
			readonly onValueChange?: (value: string) => void;
			/** False when the items given are the answer already. */
			readonly shouldFilter?: boolean;
			readonly loop?: boolean;
		}
	>("command"),
	Input: primitives.component<
		Omit<ComponentProps<"input">, "onChange" | "type" | "value"> & {
			readonly value?: string;
			readonly onValueChange?: (value: string) => void;
		}
	>("command-input"),
	List: primitives.component<ComponentProps<"div">>("command-list"),
	Empty: primitives.component<ComponentProps<"div">>("command-empty"),
	Group: primitives.component<Omit<ComponentProps<"div">, "value"> & { readonly heading?: ReactNode }>("command-group"),
	Item: primitives.component<
		Omit<ComponentProps<"div">, "onSelect"> & {
			readonly value?: string;
			readonly keywords?: string[];
			readonly disabled?: boolean;
			/** It is the choice made: a check stands at its end. */
			readonly checked?: boolean;
			readonly onSelect?: (value: string) => void;
		}
	>("command-item"),
};

/** One thing in a list: a picture, its words, and what can be done with it. */
export const Item = {
	Group: part<"div">("item-group"),
	Root: primitives.component<
		PartProps<"div"> & { readonly variant?: "plain" | "outline" | "muted"; readonly size?: "small" | "medium" }
	>("item"),
	Media: part<"div">("item-media"),
	Content: part<"div">("item-content"),
	Title: part<"div">("item-title"),
	Description: part<"p">("item-description"),
	Actions: part<"div">("item-actions"),
};

export type CardProps = PartProps<"div"> & {
	/** "fill" by default. "quiet" is fainter, for a large one. "outline" is a line on the page. */
	readonly variant?: "fill" | "quiet" | "outline";
	readonly size?: "small" | "medium";
	/** What is in it reaches its edge, such as rows with a line between them: `data-flush`. */
	readonly flush?: boolean;
};

/** A box around what belongs together: figures, an account, a list. What an agent asks for is a `Request`. */
export const Card = {
	Root: primitives.component<CardProps>("card"),
	/** Its title, and beside it a count or a button. */
	Header: part<"div">("card-header"),
	Title: part<"div">("card-title"),
	Description: part<"div">("card-description"),
	Footer: part<"div">("card-footer"),
};

/** What an agent needs from a person: a question, a yes, a secret. */
export const Request = {
	/**
	 * Its card in the conversation. `docked`, it stands on the message box instead (`data-docked`): it scrolls by itself, and
	 * whoever docks it gives it its place, and the round of its two upper corners in `--dock-radius`.
	 */
	Root: primitives.component<Omit<PartProps<"div">, "asChild"> & { readonly docked?: boolean }>("request"),
	/** The quiet line over it: what kind it is, and where it stands. */
	Header: part<"div">("request-header"),
	/** What is asked, in one sentence. "small" for the words of one question among several. */
	Title: primitives.component<PartProps<"div"> & { readonly size?: "small" | "medium" }>("request-title"),
	/** Why. */
	Description: part<"div">("request-description"),
	/** The form that answers it. */
	Body: part<"div">("request-body"),
	/** What it is about, word for word: a report, or a command with `code`. A long one scrolls, so it needs an `aria-label`. */
	Quote: primitives.component<PartProps<"pre"> & { readonly code?: boolean }>("request-quote"),
	/** The answers, the one that goes ahead last. */
	Footer: part<"div">("request-footer"),
};

export type StepProps = {
	/** Where it stands: `data-state`. */
	readonly state: "done" | "current" | "waiting";
	/** The current one is being worked on right now: its mark turns. */
	readonly busy?: boolean;
};

/** What is done, under way and still to do, in order. */
export const Steps = {
	Root: part<"ol">("steps"),
	/** Its mark and its words. Say where it stands in words too, for a screen reader. */
	Step: primitives.component<Omit<PartProps<"li">, "asChild"> & StepProps>("step"),
	/** The mark alone, where only one step shows. */
	Mark: primitives.component<ComponentProps<"span"> & StepProps>("step-mark"),
};

/** Rows of the sidebar, for `CodingRailSections` and the like. */
export const Rail = {
	Group: part<"div">("rail-group"),
	Label: part<"div">("rail-label"),
	List: part<"ul">("rail-list"),
	Item: part<"li">("rail-item"),
	Row: primitives.component<PartProps<"button"> & { readonly active?: boolean; readonly size?: "small" | "medium" }>(
		"rail-row",
	),
	/** A button at the row's end, beside the `Row` in its `Item`. */
	Action: part<"button">("rail-action"),
	/** Rows under a row. */
	Sub: part<"ul">("rail-sub"),
};

export type Tone = "neutral" | "information" | "positive" | "warning" | "danger";

/** A short state or a count. */
export const Badge = primitives.component<
	PartProps<"span"> & { readonly tone?: Tone; readonly variant?: "fill" | "outline" }
>("badge");

/** Something to know before going on, where it matters. */
export const Alert = {
	Root: primitives.component<PartProps<"div"> & { readonly tone?: Tone }>("alert"),
	Title: part<"div">("alert-title"),
	Description: part<"div">("alert-description"),
	Actions: part<"div">("alert-actions"),
};

/** What went wrong, where it did. Draws nothing without a text. */
export const ErrorLine = primitives.component<{ readonly text: string | undefined }>("error-line");

/** Nothing here yet, and what to do about it. Not for a read under way (`Loading`) or one that failed (`ErrorLine`). */
export const Empty = {
	Root: part<"div">("empty"),
	Media: part<"div">("empty-media"),
	Title: part<"div">("empty-title"),
	Description: part<"div">("empty-description"),
	Actions: part<"div">("empty-actions"),
};

/** A first read under way, in words. */
export const Loading = primitives.component<ComponentProps<"p">>("loading");
/** Something under way, in a button or beside words that say what. */
export const Spinner = primitives.component<ComponentProps<"svg">>("spinner");
/** Holds the place of what is being read. */
export const Skeleton = part<"div">("skeleton");
/** How much is done, out of 100. */
export const Progress = primitives.component<ComponentProps<"div"> & { readonly value: number; readonly tone?: Tone }>(
	"progress",
);
export const Separator = primitives.component<
	ComponentProps<"div"> & { readonly orientation?: "horizontal" | "vertical" }
>("separator");
export const Kbd = part<"kbd">("kbd");
