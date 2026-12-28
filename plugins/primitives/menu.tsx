import { usePopup } from "@earendil-works/pi-roam/v1/web";
import type { CSSProperties } from "react";
import type { MenuContentProps, MenuRootProps, PartProps } from "./primitives.web.ts";
import { DropdownMenu } from "./radix.js";

export function MenuRoot({ onOpenChange, children }: MenuRootProps) {
	const popup = usePopup();
	return (
		<DropdownMenu.Root
			onOpenChange={(next) => {
				popup.onOpenChange(next);
				onOpenChange?.(next);
			}}
			open={popup.open}
		>
			{children}
		</DropdownMenu.Root>
	);
}

/** Radix's measures under the names of the contract, which outlive a change of what is under it. */
// SAFETY: every key is a custom property, which React passes on as it is and its type leaves out.
const MEASURES = {
	"--menu-trigger-width": "var(--radix-dropdown-menu-trigger-width)",
	"--menu-available-height": "var(--radix-dropdown-menu-content-available-height)",
	"--menu-origin": "var(--radix-dropdown-menu-content-transform-origin)",
} as CSSProperties;

export function MenuContent({ style, ...props }: MenuContentProps) {
	return <DropdownMenu.Content {...props} style={{ ...MEASURES, ...style }} />;
}

export function ItemIndicator({ children, ...props }: PartProps<"span">) {
	return (
		<DropdownMenu.ItemIndicator {...props}>
			{children ?? (
				<svg
					aria-hidden="true"
					fill="none"
					stroke="currentColor"
					strokeLinecap="round"
					strokeLinejoin="round"
					strokeWidth="2"
					viewBox="0 0 24 24"
				>
					<path d="M20 6 9 17l-5-5" />
				</svg>
			)}
		</DropdownMenu.ItemIndicator>
	);
}
