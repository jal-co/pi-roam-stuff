// The services a person can connect: where each one is, what Pi asks for, and the only tools an agent gets.
// Another service of a known provider is one more entry here; another provider also needs its sign-in in `server/providers.ts`.
import { oneOf, type Static, str } from "@earendil-works/pi-roam/v1";
import { type ActionKind, isWorking, WORKING_KINDS } from "./rules.ts";

/** Who a person signs in with. Services of one provider share its client. */
export const ProviderId = oneOf("google", "microsoft");
export type ProviderId = Static<typeof ProviderId>;
export const BuiltInId = oneOf(
	"gmail",
	"calendar",
	"drive",
	"docs",
	"sheets",
	"slides",
	"tasks",
	"contacts",
	"chat",
	"outlook",
	"outlook-calendar",
	"onedrive",
	"entra",
);
export type BuiltInId = Static<typeof BuiltInId>;
/** A built-in service, or one a person added (`added.ts`). */
export const ServiceId = str({ min: 1, max: 64 });
export type ServiceId = string;

export interface Service {
	readonly provider: ProviderId;
	readonly title: string;
	/** Its MCP server; Microsoft's one API, Graph, for each of theirs. */
	readonly url: string;
	/** What has to be turned on in a Google Cloud project for it. Microsoft wants nothing of the kind. */
	readonly apis: readonly string[];
	readonly scopes: readonly string[];
	/** What Pi asks for too, and does without where the provider doesn't give it. */
	readonly wished?: readonly string[];
	/** What Pi asks for on top, only once a person lets agents ask to send. */
	readonly sendScope?: string;
	/** What each tool does. Everything else the server lists (forward, trash, share, delete an event) is left out and refused. */
	readonly tools: Readonly<Record<string, ActionKind>>;
}

export const PROVIDER_TITLES: Readonly<Record<ProviderId, string>> = { google: "Google", microsoft: "Microsoft" };

const SCOPE = "https://www.googleapis.com/auth/";
/** Says whose account it is, for a service that has no word on that itself. */
const WHOSE = `${SCOPE}userinfo.email`;
/** Where all of Microsoft's services answer. */
export const GRAPH = "https://graph.microsoft.com/v1.0";
/** Says whose account it is. */
const ME = "User.Read";

export const SERVICES: Readonly<Record<BuiltInId, Service>> = {
	gmail: {
		provider: "google",
		title: "Gmail",
		url: "https://gmailmcp.googleapis.com/mcp/v1",
		apis: ["gmail.googleapis.com", "gmailmcp.googleapis.com"],
		scopes: ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.drafts.create"],
		// The narrowest that sends: it reads, changes and deletes nothing. Google's `forward` would need far more.
		sendScope: "https://www.googleapis.com/auth/gmail.send",
		tools: {
			search_threads: "read",
			get_thread: "read",
			get_message: "read",
			list_labels: "read",
			list_drafts: "read",
			get_draft: "read",
			create_draft: "draft",
			// Its `replyThreadId` answers, its `draftId` sends a draft: Google's `reply` picks recipients itself.
			send_message: "send",
		},
	},
	calendar: {
		provider: "google",
		title: "Google Calendar",
		url: "https://calendarmcp.googleapis.com/mcp/v1",
		apis: ["calendar-json.googleapis.com", "calendarmcp.googleapis.com"],
		scopes: [`${SCOPE}calendar.calendarlist.readonly`, `${SCOPE}calendar.events.freebusy`, `${SCOPE}calendar.events`],
		wished: [WHOSE],
		tools: {
			list_calendars: "read",
			list_events: "read",
			search_events: "read",
			get_event: "read",
			suggest_time: "read",
			create_event: "write",
			update_event: "write",
			respond_to_event: "write",
		},
	},
	drive: {
		provider: "google",
		title: "Google Drive",
		url: "https://drivemcp.googleapis.com/mcp/v1",
		apis: ["drive.googleapis.com", "drivemcp.googleapis.com"],
		scopes: ["https://www.googleapis.com/auth/drive.readonly"],
		tools: {
			search_files: "read",
			list_recent_files: "read",
			get_file_metadata: "read",
			read_file_content: "read",
			download_file_content: "read",
			list_shared_drives: "read",
			get_shared_drive_metadata: "read",
		},
	},
	docs: {
		provider: "google",
		title: "Google Docs",
		url: "https://docsmcp.googleapis.com/mcp/v1",
		apis: ["docs.googleapis.com", "docsmcp.googleapis.com"],
		scopes: [`${SCOPE}documents`],
		wished: [WHOSE],
		tools: { read_doc: "read", update_doc: "write" },
	},
	sheets: {
		provider: "google",
		title: "Google Sheets",
		url: "https://sheetsmcp.googleapis.com/mcp/v1",
		apis: ["sheets.googleapis.com", "sheetsmcp.googleapis.com"],
		scopes: [`${SCOPE}spreadsheets`],
		wished: [WHOSE],
		tools: {
			get_spreadsheet: "read",
			get_values: "read",
			update_values: "write",
			update_formulas: "write",
			append_values: "write",
			batch_clear_values: "write",
			insert_dimension: "write",
			copy_sheet_to_another_spreadsheet: "write",
			update_spreadsheet: "write",
		},
	},
	slides: {
		provider: "google",
		title: "Google Slides",
		url: "https://slidesmcp.googleapis.com/mcp/v1",
		apis: ["slides.googleapis.com", "slidesmcp.googleapis.com"],
		scopes: [`${SCOPE}presentations`],
		wished: [WHOSE],
		tools: {
			read_presentation: "read",
			read_slide_page: "read",
			read_slide_page_thumbnail: "read",
			update_presentation: "write",
		},
	},
	tasks: {
		provider: "google",
		title: "Google Tasks",
		url: "https://tasksmcp.googleapis.com/mcp/v1",
		apis: ["tasksmcp.googleapis.com"],
		scopes: [`${SCOPE}tasks`],
		wished: [WHOSE],
		tools: {
			list_task_lists: "read",
			list_tasks: "read",
			get_task: "read",
			create_task: "write",
			update_task: "write",
			complete_task: "write",
			uncomplete_task: "write",
			move_task: "write",
			undelete_task: "write",
			create_task_list: "write",
			update_task_list: "write",
		},
	},
	contacts: {
		provider: "google",
		title: "Google Contacts",
		url: "https://people.googleapis.com/mcp/v1",
		apis: ["people.googleapis.com"],
		scopes: [`${SCOPE}contacts.readonly`],
		// A private account has no directory of colleagues.
		wished: [`${SCOPE}directory.readonly`, WHOSE],
		tools: { search_contacts: "read", search_directory_people: "read" },
	},
	chat: {
		provider: "google",
		title: "Google Chat",
		url: "https://chatmcp.googleapis.com/mcp/v1",
		apis: ["chat.googleapis.com", "chatmcp.googleapis.com"],
		scopes: [
			`${SCOPE}chat.spaces.readonly`,
			`${SCOPE}chat.memberships.readonly`,
			`${SCOPE}chat.messages.readonly`,
			`${SCOPE}chat.messages.create`,
		],
		wished: [WHOSE],
		tools: {
			search_conversations: "read",
			list_messages: "read",
			search_messages: "read",
			list_memberships: "read",
			send_message: "write",
		},
	},
	outlook: {
		provider: "microsoft",
		title: "Outlook",
		url: GRAPH,
		apis: [],
		// There is no narrower one for drafts. Pi has no tool that changes or deletes a mail.
		scopes: [ME, "Mail.ReadWrite"],
		sendScope: "Mail.Send",
		tools: {
			search_messages: "read",
			get_message: "read",
			get_conversation: "read",
			read_attachment: "read",
			list_folders: "read",
			list_drafts: "read",
			get_draft: "read",
			create_draft: "draft",
			send_message: "send",
		},
	},
	"outlook-calendar": {
		provider: "microsoft",
		title: "Outlook Calendar",
		url: GRAPH,
		apis: [],
		scopes: [ME, "Calendars.ReadWrite"],
		tools: {
			list_calendars: "read",
			list_events: "read",
			get_event: "read",
			check_availability: "read",
			create_event: "write",
			update_event: "write",
			respond_to_event: "write",
		},
	},
	onedrive: {
		provider: "microsoft",
		title: "OneDrive",
		url: GRAPH,
		apis: [],
		scopes: [ME, "Files.Read"],
		tools: { search_files: "read", list_folder: "read", get_file: "read", read_file: "read" },
	},
	// Active Directory, as it is called today. An administrator of the company has to approve it once.
	entra: {
		provider: "microsoft",
		title: "Microsoft Entra ID",
		url: GRAPH,
		apis: [],
		scopes: [ME, "User.Read.All", "GroupMember.Read.All", "Team.ReadBasic.All"],
		tools: {
			search_people: "read",
			get_person: "read",
			list_direct_reports: "read",
			list_person_groups: "read",
			list_my_teams: "read",
			search_groups: "read",
			list_group_members: "read",
		},
	},
};

export const PROVIDER_IDS = Object.keys(PROVIDER_TITLES) as ProviderId[];
export const SERVICE_IDS = Object.keys(SERVICES) as BuiltInId[];
export const builtIn = (service: ServiceId): BuiltInId | undefined => SERVICE_IDS.find((one) => one === service);
/** Where a person takes back what they always allowed at the provider. */
export const SAVED_ANSWERS: { readonly [P in ProviderId]?: string } = {
	google: "https://studio.workspace.google.com/settings",
};

/** What a person reads for a service: an added one brings its own name. */
export const titleOf = (service: ServiceId, title?: string): string => {
	const known = builtIn(service);
	return known ? SERVICES[known].title : title || "A service";
};

/** What `tool` does, `undefined` for one agents never get. */
export const kindOf = (service: ServiceId, tool: string): ActionKind | undefined => {
	const known = builtIn(service);
	const tools = known ? SERVICES[known].tools : {};
	const kind = Object.hasOwn(tools, tool) ? tools[tool] : undefined;
	return kind && isWorking(kind) ? kind : undefined;
};
/** The kinds of action `service` has. */
export const kindsOf = (service: BuiltInId) =>
	WORKING_KINDS.filter((kind) => Object.values(SERVICES[service].tools).includes(kind));
