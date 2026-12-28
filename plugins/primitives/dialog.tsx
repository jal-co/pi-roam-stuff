import { useSheet } from "@earendil-works/pi-roam/v1/web";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { ButtonPart } from "./form.tsx";
import { Cross } from "./icons.tsx";
import type { Dialog as DialogParts, DialogRootProps } from "./primitives.web.ts";
import { Dialog } from "./radix.js";

/** What the focus goes back to: a menu's item is gone with its menu, so the button that opened the menu. */
function focusedNow(): Element | null {
	const button = document.activeElement?.closest("[role=menu]")?.getAttribute("aria-labelledby");
	return button ? document.getElementById(button) : document.activeElement;
}

export function DialogRoot({ onClose, busy = false, children }: DialogRootProps) {
	const { open, close, isOpen } = useSheet();
	const [opener] = useState(focusedNow);
	const ended = useRef<(() => void) | undefined>(undefined);
	useEffect(() => {
		// Unset once it is gone: its sheet ends after that, when another dialog may stand in its place.
		ended.current = onClose;
		return () => {
			ended.current = undefined;
		};
	}, [onClose]);
	useEffect(() => open("dialog", { ended: () => ended.current?.() }), [open]);
	// Radix gives the focus back to a dialog's own trigger, and this one has none.
	useEffect(
		() => () => {
			setTimeout(() => {
				// Only where nothing else took it: another dialog, a page it led to.
				if (opener instanceof HTMLElement && opener !== document.body && document.activeElement?.contains(opener))
					opener.focus();
			});
		},
		[opener],
	);
	return (
		<Dialog.Root onOpenChange={(next) => next || busy || close()} open={isOpen("dialog")}>
			{children}
		</Dialog.Root>
	);
}

export function DialogContent({ closeLabel, children, ...props }: ComponentProps<typeof DialogParts.Content>) {
	return (
		<Dialog.Portal>
			<Dialog.Overlay data-primitive="dialog-overlay" />
			<Dialog.Content {...props} data-primitive="dialog-content">
				{children}
				{closeLabel === undefined ? null : (
					<span data-primitive="dialog-corner">
						<Dialog.Close asChild>
							<ButtonPart aria-label={closeLabel} iconOnly size="small" variant="ghost">
								<Cross />
							</ButtonPart>
						</Dialog.Close>
					</span>
				)}
			</Dialog.Content>
		</Dialog.Portal>
	);
}
