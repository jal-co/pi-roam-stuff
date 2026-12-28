import { usePopup } from "@earendil-works/pi-roam/v1/web";
import { type CSSProperties, useEffect, useEffectEvent, useRef } from "react";
import type { PopupRootProps } from "./primitives.web.ts";

/** What floats, open as one of the page's popups: Back closes it, also when the plugin holds its state. */
export function usePagePopup({ open, onOpenChange }: Pick<PopupRootProps, "open" | "onOpenChange">) {
	const popup = usePopup();
	const change = popup.onOpenChange;
	useEffect(() => {
		if (open !== undefined) change(open);
	}, [open, change]);
	const was = useRef(false);
	const closed = useEffectEvent(() => {
		if (open) onOpenChange?.(false);
	});
	useEffect(() => {
		if (was.current && !popup.open) closed();
		was.current = popup.open;
	}, [popup.open]);
	return {
		open: open ?? popup.open,
		onOpenChange: (next: boolean) => {
			if (open === undefined) change(next);
			onOpenChange?.(next);
		},
	};
}

/** Radix's measures under the names of the contract, which outlive a change of what is under it. */
export function measures(part: "dropdown-menu" | "popover" | "tooltip" | "hover-card", style?: CSSProperties) {
	const own = {
		"--trigger-width": `var(--radix-${part}-trigger-width)`,
		"--available-height": `var(--radix-${part}-content-available-height)`,
		"--origin": `var(--radix-${part}-content-transform-origin)`,
	};
	return { ...own, ...style };
}
