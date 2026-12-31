// A request answered on the board itself: `RequestSheet`, the same as in the chat. A closed
// one, from the history, shows how it ended.
import { type RequestId, RequestInbox, type RequestInboxPage, type Static } from "@earendil-works/pi-roam/v1";
import { RequestSheet, useAction, useHeld, useRequest } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import { Button, Dialog, ErrorLine } from "./primitives.web.ts";
import { ago } from "./list.tsx";

export type Requests = Static<typeof RequestInboxPage>["rows"];

const SHOWN = 50;

/** The requests waiting on you, or, asked for, those already closed: read again each time the inbox says it changed. */
export function useRequests(closed: boolean, wanted = true): { readonly rows: Requests | undefined; readonly error: string | undefined } {
	const hold = useHeld(RequestInbox, {}, ["revision"]);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const revision = held?.data.revision;
	const { overlap } = useAction(held);
	const [rows, setRows] = useState<Requests>();
	const [error, setError] = useState<string>();
	// biome-ignore lint/correctness/useExhaustiveDependencies: `revision` is the reason to read again
	useEffect(() => {
		if (held === undefined || !wanted) return;
		let live = true;
		void overlap((ctx) => (closed ? held.plain.page({ limit: SHOWN, closed: true }, ctx) : held.plain.actionablePage({ limit: SHOWN }, ctx))).then((result) => {
			if (!live) return;
			setError(result.kind === "failed" ? result.error : undefined);
			if (result.kind === "done") setRows(result.value.rows);
		});
		return () => {
			live = false;
		};
	}, [held, revision, overlap, closed, wanted]);
	return { rows, error: error ?? (hold.kind === "failed" ? hold.error : undefined) };
}

const ENDS = { resolved: "Answered", declined: "Declined", expired: "Expired", closed: "Closed" } as const;

/** How a request ended, in a word or two. */
export function endOf(view: Requests[number]): string {
	const kind = view.outcome?.kind;
	return kind === undefined ? "Waiting" : ENDS[kind];
}

export function Answer({
	request,
	href,
	onClose,
}: {
	readonly request: RequestId;
	/** Where it was asked. */
	readonly href: string | undefined;
	readonly onClose: () => void;
}) {
	const state = useRequest(request);
	const { shown } = state;
	const over = shown !== undefined && (shown.outcome !== null || shown.youAnswered || shown.youDeclined === true);
	const [openAtFirst, setOpenAtFirst] = useState<boolean>();
	if (shown !== undefined && openAtFirst === undefined) setOpenAtFirst(!over);
	// Answered here: done. One that had ended already stays to be read.
	useEffect(() => {
		if (openAtFirst && over) onClose();
	}, [openAtFirst, over, onClose]);
	return (
		<Dialog.Root onClose={onClose}>
			<Dialog.Content
				data-ui="command"
				aria-describedby={undefined}
				className="font-sans sm:max-w-xl"
				closeLabel="Close"
				onOpenAutoFocus={(event: Event) => {
					// A form without a field of its own to start in: the dialog, not its Close.
					event.preventDefault();
					(event.currentTarget as HTMLElement).focus();
				}}
			>
				<Dialog.Title className="sr-only">Request</Dialog.Title>
				<Dialog.Body>
					{state.failed ? (
						<div className="flex items-center gap-2 pr-8">
							<div className="flex-1"><ErrorLine text="Couldn't read this request." /></div>
							<Button size="small" variant="outline" onClick={state.retry}>Try again</Button>
						</div>
					) : (
						// Ask's, where it is installed; Pi Roam's own otherwise.
						<div data-guest-of="command">
							<RequestSheet
								state={state}
								requester={
									shown && (
										<div data-ui="command">
											<p data-request-from="" className="flex items-center gap-x-3 pr-8 font-sans text-xs text-muted-foreground">
												<span className="min-w-0 truncate" title={shown.asker}>{shown.asker}</span>
												<span className="shrink-0">{ago(shown.raisedAt)}</span>
												{href && <a className="shrink-0 text-foreground underline-offset-4 hover:underline" href={href}>Open session</a>}
											</p>
										</div>
									)
								}
							/>
						</div>
					)}
				</Dialog.Body>
			</Dialog.Content>
		</Dialog.Root>
	);
}
