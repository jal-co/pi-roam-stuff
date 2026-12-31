// How calls to the services that come with the plugin are named: what each does, and its fields. A field that isn't here
// shows under its own name.
import type { Card, CardField, Words } from "./pack.ts";
import { type BuiltInId, builtIn, type ServiceId } from "./services.ts";

const w = (en: string, de: string): Words => ({ en, de });
const named = (path: string, en: string, de: string, more: Partial<CardField> = {}): CardField => ({
	path,
	label: { en, de },
	...more,
});
const MOST = named("pageSize", "At most", "Höchstens", { minor: true });
const LIMIT = named("limit", "At most", "Höchstens", { minor: true });
const SEARCH = named("query", "Search for", "Suche nach");
const ZONE = named("timeZone", "Time zone", "Zeitzone", { minor: true });

const INVITES = {
	ALL: w("all guests", "alle Gäste"),
	EXTERNAL_ONLY: w("only guests from outside", "nur Gäste von außerhalb"),
	NONE: w("nobody", "niemand"),
};
const ANSWERS = {
	accepted: w("Yes", "Ja"),
	declined: w("No", "Nein"),
	tentative: w("Maybe", "Vielleicht"),
};
const guests = (path: string, en: string, de: string): CardField[] => [
	named(path, en, de),
	named(`${path}.email`, "Email", "E-Mail"),
	named(`${path}.displayName`, "Name", "Name"),
	named(`${path}.optionalAttendee`, "Optional", "Optional"),
];

/** What each tool does, as a person reads it. The tools of Gmail and Drive have theirs in `messages.ts`. */
const TOOLS: Readonly<Partial<Record<BuiltInId, Readonly<Record<string, Words>>>>> = {
	calendar: {
		list_calendars: w("Look at calendars", "Kalender ansehen"),
		list_events: w("Look at events", "Termine ansehen"),
		search_events: w("Search events", "Termine suchen"),
		get_event: w("Read an event", "Termin lesen"),
		suggest_time: w("Find a free time", "Freie Zeit finden"),
		create_event: w("Create an event", "Termin anlegen"),
		update_event: w("Change an event", "Termin ändern"),
		respond_to_event: w("Answer an invitation", "Einladung beantworten"),
	},
	docs: {
		read_doc: w("Read a document", "Dokument lesen"),
		update_doc: w("Edit a document", "Dokument bearbeiten"),
	},
	sheets: {
		get_spreadsheet: w("Look at a spreadsheet", "Tabelle ansehen"),
		get_values: w("Read cells", "Zellen lesen"),
		update_values: w("Fill in cells", "Zellen ausfüllen"),
		update_formulas: w("Set formulas", "Formeln setzen"),
		append_values: w("Add rows", "Zeilen anfügen"),
		batch_clear_values: w("Empty cells", "Zellen leeren"),
		insert_dimension: w("Insert rows or columns", "Zeilen oder Spalten einfügen"),
		copy_sheet_to_another_spreadsheet: w("Copy a sheet", "Tabellenblatt kopieren"),
		update_spreadsheet: w("Change a spreadsheet", "Tabelle ändern"),
	},
	slides: {
		read_presentation: w("Read a presentation", "Präsentation lesen"),
		read_slide_page: w("Read a slide", "Folie lesen"),
		read_slide_page_thumbnail: w("Look at a slide", "Folie ansehen"),
		update_presentation: w("Edit a presentation", "Präsentation bearbeiten"),
	},
	tasks: {
		list_task_lists: w("Look at task lists", "Aufgabenlisten ansehen"),
		list_tasks: w("Look at tasks", "Aufgaben ansehen"),
		get_task: w("Read a task", "Aufgabe lesen"),
		create_task: w("Create a task", "Aufgabe anlegen"),
		update_task: w("Change a task", "Aufgabe ändern"),
		complete_task: w("Complete a task", "Aufgabe erledigen"),
		uncomplete_task: w("Reopen a task", "Aufgabe wieder öffnen"),
		move_task: w("Move a task", "Aufgabe verschieben"),
		undelete_task: w("Restore a task", "Aufgabe wiederherstellen"),
		create_task_list: w("Create a task list", "Aufgabenliste anlegen"),
		update_task_list: w("Rename a task list", "Aufgabenliste umbenennen"),
	},
	contacts: {
		search_contacts: w("Search contacts", "Kontakte suchen"),
		search_directory_people: w("Search colleagues", "Kollegen suchen"),
	},
	chat: {
		search_conversations: w("Search conversations", "Unterhaltungen suchen"),
		list_messages: w("Read messages", "Nachrichten lesen"),
		search_messages: w("Search messages", "Nachrichten suchen"),
		list_memberships: w("Look at who is in a conversation", "Teilnehmer ansehen"),
		send_message: w("Send a message", "Nachricht senden"),
	},
	outlook: {
		search_messages: w("Search mail", "Mails suchen"),
		get_message: w("Read a mail", "Mail lesen"),
		get_conversation: w("Read a conversation", "Unterhaltung lesen"),
		read_attachment: w("Read an attachment", "Anhang lesen"),
		list_folders: w("Look at mail folders", "Mailordner ansehen"),
		list_drafts: w("Look at drafts", "Entwürfe ansehen"),
		get_draft: w("Read a draft", "Entwurf lesen"),
		create_draft: w("Write a draft", "Entwurf schreiben"),
		send_message: w("Send a mail", "Mail senden"),
	},
	"outlook-calendar": {
		list_calendars: w("Look at calendars", "Kalender ansehen"),
		list_events: w("Look at events", "Termine ansehen"),
		get_event: w("Read an event", "Termin lesen"),
		check_availability: w("See when people are free", "Freie Zeiten ansehen"),
		create_event: w("Create an event", "Termin anlegen"),
		update_event: w("Change an event", "Termin ändern"),
		respond_to_event: w("Answer an invitation", "Einladung beantworten"),
	},
	onedrive: {
		search_files: w("Search files", "Dateien suchen"),
		list_folder: w("Look at a folder", "Ordner ansehen"),
		get_file: w("Look at a file", "Datei ansehen"),
		read_file: w("Read a file", "Datei lesen"),
	},
	entra: {
		search_people: w("Search people", "Personen suchen"),
		get_person: w("Look at a person", "Person ansehen"),
		list_direct_reports: w("See who works for someone", "Unterstellte ansehen"),
		list_person_groups: w("Look at a person's groups", "Gruppen einer Person ansehen"),
		list_my_teams: w("Look at your teams", "Eigene Teams ansehen"),
		search_groups: w("Search groups", "Gruppen suchen"),
		list_group_members: w("See who is in a group", "Mitglieder einer Gruppe ansehen"),
	},
};
export const toolWords = (service: ServiceId, tool: string): Words | undefined => {
	const known = builtIn(service);
	const tools = (known && TOOLS[known]) || {};
	return Object.hasOwn(tools, tool) ? tools[tool] : undefined;
};

const FIELDS: Readonly<Record<BuiltInId, readonly CardField[]>> = {
	gmail: [
		SEARCH,
		named("to", "To", "An"),
		named("cc", "Cc", "Cc"),
		named("bcc", "Bcc", "Bcc"),
		named("subject", "Subject", "Betreff"),
		named("body", "Text", "Text"),
		named("htmlBody", "Formatted text", "Formatierter Text"),
		named("threadId", "Conversation", "Unterhaltung"),
		named("messageId", "Mail", "Mail"),
		MOST,
	],
	calendar: [
		SEARCH,
		named("summary", "Title", "Titel"),
		named("responseStatus", "Answer", "Antwort", { values: ANSWERS }),
		named("responseComment", "Comment", "Kommentar"),
		named("startTime", "Starts", "Beginn", { as: "date" }),
		named("endTime", "Ends", "Ende", { as: "date" }),
		named("allDay", "All day", "Ganztägig"),
		named("recurrenceData", "Repeats", "Wiederholung"),
		named("location", "Place", "Ort"),
		...guests("attendees", "Guests", "Gäste"),
		named("attendeeEmails", "Guests", "Gäste"),
		...guests("addedAttendees", "New guests", "Neue Gäste"),
		named("addedAttendeeEmails", "New guests", "Neue Gäste"),
		named("removedAttendeeEmails", "Guests taken out", "Entfernte Gäste"),
		named("description", "Description", "Beschreibung"),
		named("notificationLevel", "Google writes to", "Google schreibt an", { values: INVITES }),
		named("addGoogleMeetUrl", "With Google Meet", "Mit Google Meet"),
		named("calendarId", "Calendar", "Kalender", { minor: true }),
		ZONE,
		named("eventId", "Event ID", "Termin-ID", { minor: true }),
		MOST,
	],
	drive: [SEARCH, named("fileId", "File", "Datei"), MOST],
	docs: [
		named("requests", "Changes", "Änderungen"),
		named("requests.insertText.text", "Text", "Text"),
		named("requests.replaceAllText.containsText.text", "Look for", "Suche nach"),
		named("requests.replaceAllText.replaceText", "Replace with", "Ersetze durch"),
		named("documentId", "Document ID", "Dokument-ID", { minor: true }),
	],
	sheets: [
		named("range", "Cells", "Zellen"),
		named("ranges", "Cells", "Zellen"),
		named("values", "Values", "Werte"),
		named("formulas", "Formulas", "Formeln"),
		named("requests", "Changes", "Änderungen"),
		named("spreadsheetId", "Spreadsheet ID", "Tabellen-ID", { minor: true }),
		named("destinationSpreadsheetId", "Goes to spreadsheet ID", "Kommt in Tabellen-ID", { minor: true }),
	],
	slides: [
		named("requests", "Changes", "Änderungen"),
		named("requests.insertText.text", "Text", "Text"),
		named("requests.replaceAllText.containsText.text", "Look for", "Suche nach"),
		named("requests.replaceAllText.replaceText", "Replace with", "Ersetze durch"),
		named("presentationId", "Presentation ID", "Präsentations-ID", { minor: true }),
	],
	tasks: [
		named("title", "Title", "Titel"),
		named("description", "Description", "Beschreibung"),
		named("scheduledDate", "On", "Am", { as: "date" }),
		named("scheduledTime", "At", "Um"),
		named("deadlineDate", "Due", "Fällig", { as: "date" }),
		named("starred", "Starred", "Markiert"),
		named("recurrenceRule", "Repeats", "Wiederholung"),
		ZONE,
		named("taskListId", "List ID", "Listen-ID", { minor: true }),
		named("destinationTaskListId", "To list ID", "In Listen-ID", { minor: true }),
		named("precedingTaskId", "After task ID", "Nach Aufgaben-ID", { minor: true }),
		named("taskId", "Task ID", "Aufgaben-ID", { minor: true }),
	],
	contacts: [SEARCH, MOST],
	chat: [
		SEARCH,
		named("messageText", "Message", "Nachricht"),
		named("conversationId", "Conversation ID", "Unterhaltungs-ID", { minor: true }),
		named("threadId", "Thread ID", "Thread-ID", { minor: true }),
		MOST,
	],
	outlook: [
		SEARCH,
		named("to", "To", "An"),
		named("cc", "Cc", "Cc"),
		named("bcc", "Bcc", "Bcc"),
		named("subject", "Subject", "Betreff"),
		named("body", "Text", "Text"),
		named("unread", "Unread only", "Nur ungelesene"),
		named("replyToAll", "To everyone in it", "An alle darin"),
		named("replyToMessageId", "Answers the mail", "Antwort auf die Mail", { minor: true }),
		named("conversationId", "Conversation", "Unterhaltung", { minor: true }),
		named("messageId", "Mail", "Mail", { minor: true }),
		named("folderId", "Folder", "Ordner", { minor: true }),
		LIMIT,
	],
	"outlook-calendar": [
		named("title", "Title", "Titel"),
		named("answer", "Answer", "Antwort", {
			values: { yes: ANSWERS.accepted, maybe: ANSWERS.tentative, no: ANSWERS.declined },
		}),
		named("comment", "Comment", "Kommentar"),
		named("start", "Starts", "Beginn", { as: "date" }),
		named("end", "Ends", "Ende", { as: "date" }),
		named("place", "Place", "Ort"),
		named("guests", "Guests", "Gäste"),
		named("optionalGuests", "Guests who needn't come", "Gäste, die nicht müssen"),
		named("addGuests", "New guests", "Neue Gäste"),
		named("removeGuests", "Guests taken out", "Entfernte Gäste"),
		named("addresses", "Whose", "Von wem"),
		named("text", "Description", "Beschreibung"),
		named("onlineMeeting", "With a Teams link", "Mit Teams-Link"),
		named("showAs", "Shows as", "Wird gezeigt als", {
			values: {
				free: w("free", "frei"),
				tentative: w("tentative", "mit Vorbehalt"),
				busy: w("busy", "beschäftigt"),
				oof: w("away", "abwesend"),
			},
		}),
		ZONE,
		named("calendarId", "Calendar ID", "Kalender-ID", { minor: true }),
		named("eventId", "Event ID", "Termin-ID", { minor: true }),
		LIMIT,
	],
	onedrive: [
		SEARCH,
		named("fileId", "File ID", "Datei-ID", { minor: true }),
		named("folderId", "Folder ID", "Ordner-ID", { minor: true }),
		named("driveId", "Drive ID", "Laufwerks-ID", { minor: true }),
		LIMIT,
	],
	entra: [
		SEARCH,
		named("personId", "Person", "Person"),
		named("groupId", "Group ID", "Gruppen-ID", { minor: true }),
		LIMIT,
	],
};
/** What names a call, and one of several changes in it. */
const NAMES = [
	"subject",
	"query",
	"summary",
	"title",
	"messageText",
	"range",
	"insertText.text",
	"replaceAllText.replaceText",
	"addSheet.properties.title",
	"email",
];

/** The card of a call without one from a pack. Its texts are never taken for Markdown: it names no server. */
export const ownCard = (service: ServiceId, tool: string): Card | undefined => {
	const known = builtIn(service);
	return (
		known && {
			title: "",
			host: "",
			heading: toolWords(service, tool) ?? { en: tool },
			names: [...NAMES],
			fields: [...FIELDS[known]],
		}
	);
};
