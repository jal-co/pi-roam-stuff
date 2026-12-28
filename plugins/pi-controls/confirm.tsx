// The question before an act. While the act is out only its outcome closes it; Back can't wait, so it ends the question
// and aborts the act's context, for code after the call to do nothing off-screen.
import { withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ConfirmSheetProps } from "@earendil-works/pi-roam/v1/web/kit";
import { useLayoutEffect, useRef } from "react";
import { Button, Dialog, ErrorLine, Spinner } from "./primitives.web.ts";
import { messages } from "./plugin.ts";

export function KitConfirm({ title, text, act, danger = true, onConfirm, onClose, children, data }: ConfirmSheetProps) {
	const { t } = useMessages(messages);
	const action = useAction();
	const running = useRef<AbortController>(undefined);
	const gone = useRef(false);
	// Gone with its owner (the act removed what the owner shows) is no Back: the act goes on to its end.
	useLayoutEffect(() => {
		gone.current = false;
		return () => {
			gone.current = true;
		};
	}, []);
	const ended = () => {
		if (!gone.current) running.current?.abort();
		onClose();
	};
	const go = () => {
		const abort = new AbortController();
		running.current = abort;
		void action.run(async (ctx) => {
			await onConfirm(withAbortSignal(abort.signal, ctx));
			running.current = undefined;
			onClose();
		});
	};
	return (
		<Dialog.Root busy={action.pending} onClose={ended}>
			<Dialog.Content data-ui="controls" className="font-sans sm:max-w-md" data-things-confirm="" {...data}>
				<Dialog.Header>
					<Dialog.Title>{title}</Dialog.Title>
					<Dialog.Description asChild>
						<div className="wrap-anywhere">{text}</div>
					</Dialog.Description>
				</Dialog.Header>
				{children || action.error ? <Dialog.Body>
				{children}
				<ErrorLine text={action.error} />
				</Dialog.Body> : null}
				<Dialog.Footer>
					<Button data-things-confirm-cancel="" disabled={action.pending} onClick={onClose} variant="secondary">
						{t("cancel")}
					</Button>
					<Button
						data-things-confirm-go=""
						disabled={action.pending}
						onClick={go}
						variant={danger ? "danger" : "primary"}
					>
						{action.pending ? <Spinner /> : null}
						{act}
					</Button>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	);
}
