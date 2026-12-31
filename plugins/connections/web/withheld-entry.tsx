import { Share, SheetFrame, useMessages, useSheet } from "@earendil-works/pi-roam/v1/web";
import type { EntryRendererProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { messages } from "../messages.ts";
import { builtIn, kindsOf, type ServiceId, titleOf } from "../services.ts";
import { Note } from "./parts.tsx";

type Data = { readonly service: ServiceId; readonly count: number; readonly reasons: string[] };

export function WithheldEntry({ entry }: EntryRendererProps<Data>) {
	const { t } = useMessages(messages);
	const { count, reasons, service } = entry.data;
	return (
		<Note title={t("withheld", titleOf(service), count)} tone="warning">
			{reasons.length > 0 ? t("withheldWhy", reasons.join(", ")) : null}
		</Note>
	);
}

export function UnclearEntry({ entry }: EntryRendererProps<{ readonly service: ServiceId }>) {
	const { t } = useMessages(messages);
	const { service } = entry.data;
	const known = builtIn(service);
	const mail = !known || kindsOf(known).includes("send");
	return (
		<Note title={t(mail ? "unclearTitle" : "unclearChange")} tone="warning">
			{t(mail ? "unclearText" : "unclearLook", titleOf(service))}
		</Note>
	);
}

/** One press to Pi's own Share of this chat, where Private is. */
export function PrivateEntry({ session }: EntryRendererProps<Record<string, never>>) {
	const { t } = useMessages(messages);
	const sheet = useSheet();
	return (
		<>
			<Note act={t("privateOpen")} onAct={() => sheet.open("share")} title={t("privateTitle")} tone="information">
				{t("privateText")}
			</Note>
			{sheet.isOpen("share") ? (
				<SheetFrame onClose={sheet.close} title={t("privateShare")}>
					<Share inSheet workspace={session} />
				</SheetFrame>
			) : null}
		</>
	);
}
