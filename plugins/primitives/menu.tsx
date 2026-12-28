import type { ComponentProps } from "react";
import { Check, Onward } from "./icons.tsx";
import { measures, usePagePopup } from "./popup.ts";
import type { Menu } from "./primitives.web.ts";
import { DropdownMenu } from "./radix.js";

export function MenuRoot({ children, modal, ...state }: ComponentProps<typeof Menu.Root>) {
	return (
		<DropdownMenu.Root {...usePagePopup(state)} modal={modal}>
			{children}
		</DropdownMenu.Root>
	);
}

export function MenuContent({
	style,
	sideOffset = 4,
	collisionPadding = 8,
	...props
}: ComponentProps<typeof Menu.Content>) {
	return (
		<DropdownMenu.Portal>
			<DropdownMenu.Content
				{...props}
				collisionPadding={collisionPadding}
				data-primitive="menu-content"
				sideOffset={sideOffset}
				style={measures("dropdown-menu", style)}
			/>
		</DropdownMenu.Portal>
	);
}

export function MenuSubContent({ style, ...props }: ComponentProps<typeof Menu.SubContent>) {
	return (
		<DropdownMenu.Portal>
			<DropdownMenu.SubContent {...props} data-primitive="menu-sub-content" style={measures("dropdown-menu", style)} />
		</DropdownMenu.Portal>
	);
}

export function MenuItem({ variant, ...props }: ComponentProps<typeof Menu.Item>) {
	return <DropdownMenu.Item {...props} data-primitive="menu-item" data-variant={variant} />;
}

function Chosen() {
	return (
		<DropdownMenu.ItemIndicator data-primitive="menu-item-indicator">
			<Check />
		</DropdownMenu.ItemIndicator>
	);
}

export function MenuCheckboxItem({ children, ...props }: ComponentProps<typeof Menu.CheckboxItem>) {
	return (
		<DropdownMenu.CheckboxItem {...props} data-primitive="menu-checkbox-item">
			{children}
			<Chosen />
		</DropdownMenu.CheckboxItem>
	);
}

export function MenuRadioItem({ children, ...props }: ComponentProps<typeof Menu.RadioItem>) {
	return (
		<DropdownMenu.RadioItem {...props} data-primitive="menu-radio-item">
			{children}
			<Chosen />
		</DropdownMenu.RadioItem>
	);
}

export function MenuSubTrigger({ children, ...props }: ComponentProps<typeof Menu.SubTrigger>) {
	return (
		<DropdownMenu.SubTrigger {...props} data-primitive="menu-sub-trigger">
			{children}
			<span data-primitive="menu-sub-arrow">
				<Onward />
			</span>
		</DropdownMenu.SubTrigger>
	);
}
