// What a call from the sidebar failed with, under the control it failed for. It goes when it is dismissed, and by itself
// at the next press of anything in the sidebar: a control that isn't tried again would keep it for good.
import { type Action, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect } from "react";
import { XIcon } from "./drawn/icons.js";
import { Alert, Button } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import styles from "./threads.module.css";

export function ActionError({ action }: { readonly action: Action }) {
	const { t } = useMessages(messages);
	const { error, overlap } = action;
	useEffect(() => {
		if (error === undefined) return;
		const pressed = ({ target }: MouseEvent) => {
			if (target instanceof Element && target.closest("[data-coding-rail] :is(button, a)") !== null) void overlap(clear);
		};
		document.addEventListener("click", pressed);
		return () => document.removeEventListener("click", pressed);
	}, [error, overlap]);
	if (error === undefined) return null;
	return (
		<Alert.Root className="pr-10!" tone="danger">
			<Alert.Description className="wrap-anywhere">{error}</Alert.Description>
			<Alert.Actions className="top-1.5 right-1.5">
				<Button
					aria-label={t("dismiss")}
					className={styles.dismiss}
					data-threads-dismiss=""
					onClick={() => void overlap(clear)}
					iconOnly size="tiny"
					variant="ghost"
				>
					<XIcon />
				</Button>
			</Alert.Actions>
		</Alert.Root>
	);
}

/** An action's next call clears its last error; this one does nothing else. */
const clear = () => {};
