import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { messages } from "./messages.ts";
import { Button, Dialog } from "./primitives.web.ts";

/** Asks once before something that can't be taken back, or that reads from outside. */
export function ConfirmDialog({
	title,
	text,
	act,
	danger = false,
	onConfirm,
	onClose,
}: {
	readonly title: string;
	readonly text: string;
	readonly act: string;
	readonly danger?: boolean;
	readonly onConfirm: () => Promise<void> | void;
	readonly onClose: () => void;
}) {
	const { t } = useMessages(messages);
	const [busy, setBusy] = useState(false);
	// Back may close it while it is busy, and another be open by the end.
	const shown = useRef(true);
	useEffect(() => {
		shown.current = true;
		return () => {
			shown.current = false;
		};
	}, []);
	return (
		<Dialog.Root busy={busy} onClose={onClose}>
			<Dialog.Portal>
				<Dialog.Overlay />
				<Dialog.Content data-systemmap-confirm="">
					<Dialog.Header>
						<Dialog.Title>{title}</Dialog.Title>
						<Dialog.Description>{text}</Dialog.Description>
					</Dialog.Header>
					<Dialog.Footer>
						<Button disabled={busy} onClick={onClose} variant="outline">
							{t("cancel")}
						</Button>
						<Button
							disabled={busy}
							onClick={async () => {
								setBusy(true);
								try {
									await onConfirm();
								} finally {
									if (shown.current) onClose();
								}
							}}
							variant={danger ? "danger" : "primary"}
						>
							{act}
						</Button>
					</Dialog.Footer>
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
