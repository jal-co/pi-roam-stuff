// A yes or no: stacked on the composer in a conversation, in place in the Inbox and the request's sheet.
import type { Static } from "@earendil-works/pi-roam/v1";
import { type RequestFormProps, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ReactNode } from "react";
import type { Confirm } from "./contract.ts";
import { Docked } from "./docked.tsx";
import { cn } from "./cn.ts";
import { Button, ErrorLine, Request, Spinner } from "./primitives.web.ts";
import { messages } from "./messages.ts";

type Props = RequestFormProps<Static<typeof Confirm.input>, Static<typeof Confirm.answer>>;

/** In the transcript it stands stacked on the composer, as the Questions form does (`Docked`), with its question. */
export function ConfirmForm(props: Props) {
	const { t } = useMessages(messages);
	return (
		<Docked
			form={props}
			label={t("confirmTitle")}
			withNote={(answer, note) => ({ ...answer, note })}
			sheet={(form, hint) => (
				<Request.Body className="gap-4">
					<div className="flex flex-col gap-1">
						<Request.Title asChild size="small"><p>{form.input.title}</p></Request.Title>
						{form.input.message && <Request.Description asChild><p className="whitespace-pre-wrap">{form.input.message}</p></Request.Description>}
						{form.why && <Request.Description asChild><p className="whitespace-pre-wrap">{form.why}</p></Request.Description>}
					</div>
					<ConfirmActions {...form} hint={hint} />
				</Request.Body>
			)}
		>
			<div className="contents" data-ui="ask">
				{props.mine?.note ? <p className="whitespace-pre-wrap text-sm text-muted-foreground wrap-anywhere">{props.mine.note}</p> : null}
				<ConfirmActions {...props} />
			</div>
		</Docked>
	);
}

function ConfirmActions({ canAnswer, refreshing, pending, failed, answer, decline, hint }: Props & { readonly hint?: ReactNode }) {
	const { t } = useMessages(messages);
	if (!canAnswer && !refreshing) return null;
	const disabled = pending || refreshing;
	return (
		<div className="flex flex-col gap-2 font-sans">
			<ErrorLine text={failed ? t("failed") : undefined} />
			<Request.Footer>
				<Button className={cn("text-muted-foreground", !hint && "mr-auto")} disabled={disabled} onClick={() => void decline()} title={t("skipHint")} variant="ghost">
					{t("skip")}
				</Button>
				{hint}
				<Button disabled={disabled} onClick={() => void answer({ allow: false })} variant="outline">
					{t("no")}
				</Button>
				<Button disabled={disabled} onClick={() => void answer({ allow: true })}>
					{pending ? <Spinner /> : null}
					{t("yes")}
				</Button>
			</Request.Footer>
		</div>
	);
}

/** The question, and its details under it where the agent gave some. */
export function ConfirmDescription({ input }: { readonly input: Static<typeof Confirm.input> }) {
	return (
		<>
			{input.title}
			{input.message ? <span style={{ display: "block", marginBlockStart: 4, color: "var(--semantic-color-text-secondary)", font: "var(--semantic-typography-ui-primary)", fontWeight: 400, whiteSpace: "pre-wrap" }}>{input.message}</span> : null}
		</>
	);
}
