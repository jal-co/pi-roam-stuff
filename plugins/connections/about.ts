// Which mail or file a question is about, as the service named it in an earlier answer in the same chat.
import { obj, oneOf, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { type BuiltInId, builtIn, type ServiceId } from "./services.ts";

const What = oneOf("thread", "mail", "draft", "file", "folder", "sharedDrive");
export type What = Static<typeof What>;

const MAIL = { messageId: "mail", replyToMessageId: "mail", draftId: "draft" } as const;
/** The inputs that name one thing by an ID nobody can read, and what it is. */
const NAMED: Readonly<Partial<Record<BuiltInId, Readonly<Record<string, What>>>>> = {
	gmail: { ...MAIL, threadId: "thread" },
	drive: { fileId: "file", sharedDriveId: "sharedDrive" },
	docs: { documentId: "file" },
	sheets: { spreadsheetId: "file" },
	slides: { presentationId: "file" },
	outlook: { ...MAIL, conversationId: "thread", folderId: "folder" },
	onedrive: { fileId: "file", folderId: "folder" },
};

export const About = obj({
	what: What,
	/** A mail's subject or a file's name, `""` when only the rest is known. */
	title: str(),
	from: opt(str()),
	date: opt(str()),
});
export type About = Static<typeof About>;

/** The one thing a call names, by its most telling input. */
export function namedIn(
	service: ServiceId,
	args: Readonly<Record<string, unknown>>,
): { readonly what: What; readonly id: string } | undefined {
	const known = builtIn(service);
	for (const [field, what] of Object.entries((known && NAMED[known]) ?? {})) {
		const id = args[field];
		if (typeof id === "string" && id !== "") return { what, id };
	}
	return undefined;
}
