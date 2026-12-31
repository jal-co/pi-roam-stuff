// The card of a change in a built-in service. An agent names a file or an event by its ID alone: what it is called is
// read at the service first, so that a person knows what they say yes to.
import type { Context } from "@earendil-works/pi-roam/v1";
import { isRecord } from "../json.ts";
import { ownCard } from "../own-cards.ts";
import { at, type Card, visible, type Words } from "../pack.ts";
import type { BuiltInId } from "../services.ts";
import type { Read } from "./calls.ts";

type Args = Readonly<Record<string, unknown>>;
interface Look {
	readonly tool: string;
	readonly args: Record<string, unknown>;
	/** Where the names are in the answer, the first there is. */
	readonly paths: readonly string[];
	readonly label: Words;
}

const LONGEST = 120;
const MOST_NAMES = 5;
const some = (args: Args, ...names: string[]) =>
	Object.fromEntries(names.flatMap((name) => (args[name] === undefined ? [] : [[name, args[name]]])));

/** What to look up for a call, `undefined` where it names everything itself. */
function lookFor(service: BuiltInId, args: Args): Look[] {
	const sheet = (id: unknown, label: Words): Look => ({
		tool: "get_spreadsheet",
		args: { spreadsheetId: id, fields: ["properties.title"] },
		paths: ["content.properties.title", "properties.title"],
		label,
	});
	switch (service) {
		case "calendar":
			return args.eventId === undefined
				? []
				: [
						{
							tool: "get_event",
							args: some(args, "calendarId", "eventId"),
							paths: ["summary"],
							label: { en: "Event", de: "Termin" },
						},
					];
		case "outlook-calendar":
			return args.eventId === undefined
				? []
				: (
						[
							["title", { en: "Event", de: "Termin" }],
							["when", { en: "Time", de: "Zeit" }],
							["guests.who", { en: "Guests", de: "Gäste" }],
							["organizer", { en: "Organized by", de: "Organisiert von" }],
						] as const
					).map(([path, label]) => ({
						tool: "get_event",
						args: some(args, "eventId", "timeZone"),
						paths: [path],
						label,
					}));
		case "docs":
			return [
				{
					tool: "read_doc",
					args: some(args, "documentId"),
					paths: ["content.title", "title"],
					label: { en: "Document", de: "Dokument" },
				},
			];
		case "sheets":
			return [
				sheet(args.spreadsheetId, { en: "Spreadsheet", de: "Tabelle" }),
				...(args.destinationSpreadsheetId === undefined
					? []
					: [sheet(args.destinationSpreadsheetId, { en: "Goes to", de: "Kommt in" })]),
			];
		case "slides":
			return [
				{
					tool: "read_presentation",
					args: { ...some(args, "presentationId"), fields: ["title"] },
					paths: ["content.title", "title"],
					label: { en: "Presentation", de: "Präsentation" },
				},
			];
		case "tasks":
			return args.taskId === undefined
				? []
				: [
						{
							tool: "get_task",
							args: some(args, "taskId"),
							paths: ["title"],
							label: { en: "Task", de: "Aufgabe" },
						},
					];
		case "chat":
			return [
				{
					tool: "list_memberships",
					args: some(args, "conversationId"),
					paths: ["memberships.member.displayName", "memberships.member.email"],
					label: { en: "In this conversation", de: "In dieser Unterhaltung" },
				},
			];
		default:
			return [];
	}
}

/** The answer as data: beside its text, or in it. */
function dataIn(result: Record<string, unknown>): unknown {
	if (isRecord(result.structuredContent)) return result.structuredContent;
	for (const block of Array.isArray(result.content) ? result.content : [])
		if (isRecord(block) && typeof block.text === "string")
			try {
				return JSON.parse(block.text);
			} catch {
				// Not data.
			}
	return undefined;
}

const short = (text: string) => {
	const line = visible(text).replace(/\s+/g, " ").trim();
	return line.length > LONGEST ? `${line.slice(0, LONGEST)}…` : line;
};

async function named({ args, label, paths, tool }: Look, read: Read, context: Context): Promise<Words[]> {
	try {
		const result = await read(tool, args);
		if (!result || result.isError === true) return [];
		const data = dataIn(result);
		const names = paths
			.map((path) => at(data, path).filter((one): one is string => typeof one === "string" && one.trim() !== ""))
			.find((all) => all.length > 0);
		if (!names) return [];
		const more = names.length > MOST_NAMES || (isRecord(data) && Boolean(data.nextPageToken));
		const said = short(names.slice(0, MOST_NAMES).join(", "));
		return [
			{
				en: `${label.en}: ${said}${more ? " and others" : ""}`,
				de: `${label.de ?? label.en}: ${said}${more ? " und andere" : ""}`,
			},
		];
	} catch {
		// The question comes without the name: the card has the ID.
		context.abortSignal?.throwIfAborted();
		return [];
	}
}

const INVITES: Words = {
	en: "Outlook writes to the guests about this at once.",
	de: "Outlook schreibt den Gästen dazu sofort.",
};
const REPLIES: Words = {
	en: "Outlook sends the answer to who organizes it.",
	de: "Outlook schickt die Antwort an den, der einlädt.",
};
const MAILS: Words = {
	en: "Google may email the guests about this.",
	de: "Google schreibt den Gästen dazu eventuell eine Mail.",
};

export async function changeCard(
	service: BuiltInId,
	tool: string,
	args: Args,
	read: Read,
	context: Context,
): Promise<Card> {
	const card = ownCard(service, tool);
	if (!card) throw new Error("A built-in service has cards");
	const facts = (await Promise.all(lookFor(service, args).map((look) => named(look, read, context)))).flat();
	const guests = tool === "update_event" || args.attendees !== undefined || args.attendeeEmails !== undefined;
	if (service === "calendar" && guests && args.notificationLevel !== "NONE") facts.push(MAILS);
	if (service === "outlook-calendar") {
		if (tool === "respond_to_event") facts.push(REPLIES);
		else if ([args.guests, args.optionalGuests, args.addGuests].some(Boolean) || tool === "update_event")
			facts.push(INVITES);
	}
	return facts.length > 0 ? { ...card, facts } : card;
}
