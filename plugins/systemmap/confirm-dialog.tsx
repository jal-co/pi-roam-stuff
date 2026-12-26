import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import {
	Button,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Modal,
} from "./kit/kit.js";
import { messages } from "./messages.ts";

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
		<Modal busy={busy} onClose={onClose}>
			<DialogContent data-systemmap-confirm="" showCloseButton={false}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription className="wrap-anywhere">{text}</DialogDescription>
				</DialogHeader>
				<DialogFooter>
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
						variant={danger ? "destructive" : "default"}
					>
						{act}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Modal>
	);
}
