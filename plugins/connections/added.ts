// A service a person added: an MCP server somewhere on the web. All its server or a directory says of it is text by
// others: shown and passed on, never obeyed.
import { arr, bool, obj, oneOf, opt, type Static, str } from "@earendil-works/pi-roam/v1";
import { Words } from "./pack.ts";
import { ServiceId } from "./services.ts";

/**
 * `none`: open to anyone. `oauth`: on the service's own page, where Pi registers itself. `app`: there too, with an app
 * the person registered. `key`: a key in a header.
 */
export const SignIn = oneOf("none", "oauth", "key", "app");
export type SignIn = Static<typeof SignIn>;

/** Which header a key goes in, and what stands before it there. */
export const KeyHeader = obj({ name: str({ max: 100 }), before: str({ max: 40 }) });
export type KeyHeader = Static<typeof KeyHeader>;
export const BEARER: KeyHeader = { name: "Authorization", before: "Bearer " };

const ADDED = {
	service: ServiceId,
	title: str({ min: 1, max: 80 }),
	url: str({ min: 1, max: 2000 }),
	/** The name it had in the directory, `""` for one added by its address. */
	from: str({ max: 200 }),
	header: KeyHeader,
};
const V1 = { ...ADDED, signIn: oneOf("none", "oauth", "key") };
/** As version 1 of the accounts kept it, and the things before them. Stays as it is: old stores are read with it. */
export const AddedV1 = obj(V1);
const PACKED = {
	/** The pack whose actions it is used with, for a service without an MCP server. */
	pack: opt(str({ min: 1, max: 64 })),
	/** The person confirmed that this very host is in their own network. */
	near: opt(bool()),
};
/** As version 2 kept it: before one could bring an app. */
export const AddedV2 = obj({ ...V1, ...PACKED });
export const Added = obj({ ...ADDED, signIn: SignIn, ...PACKED });
export type Added = Static<typeof Added>;

/** Why a service can't be added. */
export const Unfit = oneOf(
	"wrongAddress",
	"notHttps",
	"notPublic",
	"notReached",
	"notMcp",
	"ownApp",
	"onlyOther",
	"builtIn",
);
export type Unfit = Static<typeof Unfit>;

/** One hit of a search: what the directory says, none of it checked. */
export const Found = obj({
	name: str(),
	about: str(),
	/** Its address in the directory. */
	domain: str(),
	/** Its MCP server, `""` when it has none Pi can use. */
	url: str(),
	header: KeyHeader,
	/** Whether the directory names a header for a key. */
	keyed: bool(),
});
export type Found = Static<typeof Found>;

/** What a pack says about registering an app at its service. */
export const AppHelp = obj({
	/** Where a person does that. */
	console: str(),
	steps: arr(Words),
	/** Whether the service gives an app a secret, and wants to see it. */
	secret: oneOf("none", "optional", "needed"),
	/** It wants `localhost` in the return address. */
	localhost: opt(bool()),
});
export type AppHelp = Static<typeof AppHelp>;

/** What a pack says about making a key at its service. */
export const KeyHelp = obj({
	/** Where a person does that. */
	console: str(),
	steps: arr(Words),
});
export type KeyHelp = Static<typeof KeyHelp>;

/** Where a person without an account at the service makes one, and what to do there before they come back. */
export const SignUpHelp = obj({ page: str(), line: Words });
export type SignUpHelp = Static<typeof SignUpHelp>;

/** A service that is there through a pack: with the pack's own actions, or with an app or a key the pack helps to get. */
export const PackService = obj({
	pack: str(),
	/** It has an MCP server and is added by its address. */
	mcp: bool(),
	app: opt(AppHelp),
	key: opt(KeyHelp),
	signUp: opt(SignUpHelp),
	/** What to know before connecting it. */
	notes: arr(Words),
	title: str(),
	/** What it is for, in a few words. */
	line: opt(Words),
	/** Its address, `""` when everybody has one of their own. */
	url: str(),
	/** Hosts that are the service's own too: what the directory lists there is this service. */
	hosts: opt(arr(str())),
	/** The sign-in may do more, but Pi only reads with it. */
	onlyReads: bool(),
	/** An agent wrote it, and this person said yes to it. */
	written: opt(bool()),
});
export type PackService = Static<typeof PackService>;

/** What Pi found at an address: how to add it, or why it can't be. */
export const Offer = obj({ added: Added, unfit: str<Unfit | "">() });
export type Offer = Static<typeof Offer>;

export const hostOf = (url: string): string => URL.parse(url)?.host ?? "";

/** Servers that answer at a second address too, by the host their connector pack names. */
const ALSO_AT: Readonly<Record<string, string>> = { "executor.sh": "mcp.executor.sh" };
/** The host a server goes by, whichever of its addresses this is. */
export const serverOf = (url: string): string => {
	const host = hostOf(url);
	return ALSO_AT[host] ?? host;
};

const HEADER = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
/** Headers that steer the request itself. */
const NOT_FOR_KEYS =
	/^(host|cookie|connection|content-.*|transfer-encoding|te|trailer|upgrade|expect|accept.*|origin|referer|mcp-.*|proxy-.*|sec-.*)$/i;
export const isKeyHeader = ({ before, name }: KeyHeader): boolean =>
	HEADER.test(name) && !NOT_FOR_KEYS.test(name) && /^[\x20-\x7e]*$/.test(before);

/**
 * Well-known services whose own server says an app like Pi may sign people in by itself (looked at on 2026-12-26,
 * GitLab on 2026-12-27, those after monday on 2026-12-30). HubSpot, Asana and Slack don't: they only take apps
 * registered there by hand, and have packs that say how.
 */
export const FEATURED = [
	{ name: "Linear", domain: "linear.app", url: "https://mcp.linear.app/mcp" },
	{ name: "Notion", domain: "notion.com", url: "https://mcp.notion.com/mcp" },
	{ name: "GitLab", domain: "gitlab.com", url: "https://gitlab.com/api/v4/mcp" },
	{ name: "Canva", domain: "canva.com", url: "https://mcp.canva.com/mcp" },
	{ name: "monday", domain: "monday.com", url: "https://mcp.monday.com/mcp" },
	{ name: "Atlassian", domain: "atlassian.com", url: "https://mcp.atlassian.com/v2/mcp" },
	{ name: "ClickUp", domain: "clickup.com", url: "https://mcp.clickup.com/mcp" },
	{ name: "Todoist", domain: "todoist.com", url: "https://ai.todoist.net/mcp" },
	{ name: "Airtable", domain: "airtable.com", url: "https://mcp.airtable.com/mcp" },
	{ name: "Calendly", domain: "calendly.com", url: "https://mcp.calendly.com/" },
	{ name: "Fireflies", domain: "fireflies.ai", url: "https://api.fireflies.ai/mcp" },
	{ name: "Stripe", domain: "stripe.com", url: "https://mcp.stripe.com/" },
	{ name: "Mollie", domain: "mollie.com", url: "https://mcp.mollie.com/mcp" },
	{ name: "Webflow", domain: "webflow.com", url: "https://mcp.webflow.com/mcp" },
	{ name: "Brevo", domain: "brevo.com", url: "https://mcp.brevo.com/v1/brevo/mcp" },
	{ name: "Trello", domain: "trello.com", url: "https://mcp.trello.com/v1" },
	{ name: "Typeform", domain: "typeform.com", url: "https://api.typeform.com/mcp" },
	{ name: "Miro", domain: "miro.com", url: "https://mcp.miro.com/" },
	{ name: "Attio", domain: "attio.com", url: "https://mcp.attio.com/mcp" },
	{ name: "Granola", domain: "granola.ai", url: "https://mcp.granola.ai/mcp" },
] as const;
