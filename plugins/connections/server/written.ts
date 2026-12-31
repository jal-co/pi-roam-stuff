// Connectors agents wrote and a person said yes to. They are packs like any other, for that person's accounts alone, and
// held to more: each is read again here, changes are off at first, and none takes the place of one that is there. An
// Admin of a place can let one in there too, with an account that is shared.
import { createHash } from "node:crypto";
import {
	bool,
	EpochMs,
	epochNow,
	eq,
	type FacetHost,
	json,
	lt,
	method,
	nul,
	obj,
	oneOf,
	PersonId,
	type PiRoamPrincipal,
	queries,
	query,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { CallId } from "../activity.ts";
import { FEATURED, hostOf } from "../added.ts";
import { ConnectorFiles, type Review, type ReviewAction } from "../connector.ts";
import { isRecord } from "../json.ts";
import { visible } from "../pack.ts";
import { same } from "../requests.ts";
import type { ToolRule } from "../rules.ts";
import { SERVICE_IDS, SERVICES } from "../services.ts";
import { connectionsPlugin } from "../stored.ts";
import { PERSONAL, PlaceId } from "./book.ts";
import { isBuiltIn } from "./directory.ts";
import { publicUrl } from "./net.ts";
import { EXTENSION, type Pack, type PackFiles, packKeys, readPack, Unfit } from "./packs.ts";
import type { RestAction } from "./rest.ts";

const MOST_CHARACTERS = 60_000;
const MOST_ACTIONS = 60;
const MOST_SKILLS = 5;
/** What a pack always sends along, as JSON: a person reads it. */
const MOST_FIXED = 1000;
const MOST_NAME = 40;
const MOST_CONNECTORS = 30;
/** How many of a chat's suggestions may come to nothing within a day. */
const MOST_IN_VAIN = 5;
const DAY = 24 * 60 * 60_000;
const KEPT = 90 * DAY;

/** No pack's own name is written like this, so none that comes later can take it over. */
const OWN = "agent/";
export const isWritten = (name: string): boolean => name.startsWith(OWN);

/** Asks a server to take the call for another one than it is. */
const STEERS = /method|override|rewrite|original|forward|^via$|^prefer$/i;

/** What `plugin.json` may say of the service. A field that comes later is refused until `reviewOf` tells of it. */
const SHOWN = ["title", "line", "links", "prompts", "notes", "app"];

const no = (why: string): never => {
	throw new Unfit(why);
};
export const printOf = (files: PackFiles): string => createHash("sha256").update(same(files)).digest("base64url");

/** The connector in an agent's files. Throws what is wrong with it, in words for the agent. */
export function readWritten(files: PackFiles): Pack {
	const texts = Object.entries(files).flat();
	if (texts.join("").length > MOST_CHARACTERS) no(`a connector has at most ${MOST_CHARACTERS} characters in all`);
	if (texts.some((text) => visible(text) !== text)) no("there are characters in it nobody can see");
	const pack = readPack(files);
	const ours = (JSON.parse(files["plugin.json"] ?? "{}") as { extensions?: Record<string, unknown> }).extensions?.[
		EXTENSION
	];
	if (pack.name.length > MOST_NAME) no(`plugin.json: the name has at most ${MOST_NAME} characters`);
	for (const field of Object.keys(isRecord(ours) ? ours : {}))
		if (!SHOWN.includes(field)) no(`plugin.json: ${field} is for packs that come with a plugin`);
	const { actions, mcp, rest, skills } = pack;
	if (mcp !== "") {
		if (Object.keys((JSON.parse(files["mcp.json"] ?? "{}") as { mcpServers: object }).mcpServers).length !== 1)
			no("mcp.json names one server");
		try {
			publicUrl(mcp);
		} catch {
			no("mcp.json: the server has a public https address");
		}
	}
	if (Object.keys(actions).length > MOST_ACTIONS || Object.keys(rest?.actions ?? {}).length > MOST_ACTIONS)
		no(`a connector has at most ${MOST_ACTIONS} actions`);
	if (skills.length > MOST_SKILLS) no(`a connector has at most ${MOST_SKILLS} skills`);
	const { headers = {}, key } = rest?.server ?? {};
	for (const name of [...Object.keys(headers), ...(key ? [key.name] : [])])
		if (STEERS.test(name)) no(`actions.json: ${name} is no header a connector can set`);
	for (const [name, { body = {}, inputs = {}, query = {} }] of Object.entries(rest?.actions ?? {})) {
		if (JSON.stringify([body, query]).length > MOST_FIXED)
			no(`actions.json: ${name}: what always goes along has at most ${MOST_FIXED} characters`);
		const names = [
			...Object.keys(query),
			...Object.keys(body),
			...Object.entries(inputs).map(([own, input]) => input.name ?? own),
		];
		if (names.some((one) => /^[_x-]*(http[_-]?)?method([_-]?override)?$/i.test(one)))
			no(`actions.json: ${name}: a call is what its method says`);
	}
	return {
		...pack,
		name: `${OWN}${pack.name}`,
		skills: skills.map((skill) => ({ ...skill, id: `${OWN}${skill.id}` })),
		written: printOf(files),
	};
}

const letters = (title: string) =>
	title
		.normalize("NFKD")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]/gu, "");

/** Why it can't stand beside what is there: it has the server, or the name, of a service Pi knows. */
export function takenBy(pack: Pack, known: ReadonlyMap<string, Pack>): string | undefined {
	const { hosts, title } = pack;
	const there = hosts.map((host) => known.get(host)?.title).find(Boolean);
	if (there !== undefined || hosts.some((host) => isBuiltIn(`https://${host}`)))
		return `Connections has a connector for this server already${there ? `: ${there}` : ""}. Tell the person to connect that one`;
	const names = [
		...[...known.values()].map((one) => ({ title: one.title, host: "" })),
		...SERVICE_IDS.map((service) => ({ title: SERVICES[service].title, host: "" })),
		...FEATURED.map(({ name, url }) => ({ title: name, host: hostOf(url) })),
	];
	const taken = names.find((one) => letters(one.title) === letters(title) && !hosts.includes(one.host));
	return taken
		? `${taken.title} is the name of a service Connections knows, at another server. Give this one a title of its own`
		: undefined;
}

/** Where a login, a key or a call goes: a change keeps all of it, or an account's sign-in would go somewhere new. */
const addressesOf = ({ app, mcp, rest }: Pack): string =>
	same([mcp, rest?.server.url, rest?.server.path, rest?.server.key, app?.authorize, app?.token, app !== undefined]);
export const sameAddresses = (a: Pack, b: Pack): boolean => addressesOf(a) === addressesOf(b);

const fixedIn = ({ body = {}, query = {} }: RestAction) => {
	const all = { ...query, ...body };
	return Object.keys(all).length === 0 ? "" : ` + ${JSON.stringify(all)}`;
};

/** What `pack` would do, for the person who decides. `before`: the one it would take the place of. */
export function reviewOf(files: PackFiles, pack: Pack, before?: Pack): Review {
	const { app, hosts, mcp, name, rest, skills, title } = pack;
	const all = Object.entries(rest?.actions ?? {});
	const old = before?.rest?.actions ?? {};
	/** Part of every path: an address may say as much as an action does. */
	const folder = (rest?.server.path ?? URL.parse(rest?.server.url ?? "")?.pathname ?? "").replace(/\/+$/, "");
	const words = (one: Pack | undefined, tool: string) =>
		one && Object.hasOwn(one.actions, tool) ? one.actions[tool] : undefined;
	const shown = (some: readonly (readonly [string, RestAction])[]): ReviewAction[] =>
		some.map(([tool, action]) => {
			const known = Object.hasOwn(old, tool) ? old[tool] : undefined;
			const is = same([action, words(pack, tool)]) === same([known, words(before, tool)]);
			return {
				name: tool,
				title: action.title,
				how: `${action.method} ${folder}${action.path}${fixedIn(action)}`,
				...(!before || is ? {} : { news: known ? ("changed" as const) : ("new" as const) }),
			};
		});
	const of = (group: RestAction["group"]) =>
		all.filter(([tool, action]) => action.group === group && words(pack, tool)?.rule !== "never");
	const host = (what: Review["hosts"][number]["what"], url: string | undefined) =>
		url === undefined ? [] : [{ what, host: hostOf(url) }];
	return {
		name,
		title,
		about: (JSON.parse(files["plugin.json"] ?? "{}") as { description: string }).description,
		change: before !== undefined,
		server: hosts[0] ?? "",
		signIn: app ? "app" : rest?.server.key ? "key" : mcp === "" ? "none" : "service",
		hosts: [
			...host("authorize", app?.authorize),
			...host("token", app?.token),
			...host("console", app?.console),
			...pack.links.filter((one) => !hosts.includes(one)).map((one) => ({ what: "links" as const, host: one })),
		],
		scopes: [...(pack.scopes ?? []), ...(app?.scopes ?? []), ...(app?.sendScopes ?? [])],
		headers: Object.entries(rest?.server.headers ?? {}).map(([key, value]) => `${key}: ${value}`),
		listed: mcp !== "",
		reads: shown(of("read")),
		changes: shown(of("write")),
		sends: shown(of("send")),
		never: shown(all.filter(([tool, { group }]) => group === "delete" || words(pack, tool)?.rule === "never")),
		gone: Object.keys(old).filter((tool) => !Object.hasOwn(rest?.actions ?? {}, tool)),
		skills: skills.map(({ id, text }) => ({ name: id.slice(name.length + 1), text })),
	};
}

/** Under a new version an action may change something that only read before: whoever switched it on does so again. */
export const offAgain = ({ rest }: Pack, rules: { readonly [tool: string]: ToolRule }): { [tool: string]: ToolRule } =>
	Object.fromEntries(
		Object.entries(rules).flatMap(([tool, rule]) => {
			const action = rest && Object.hasOwn(rest.actions, tool) ? rest.actions[tool] : undefined;
			return action && action.group !== "read" && rule.rule !== "never"
				? [[tool, { ...rule, rule: "never" as const }]]
				: [];
		}),
	);

const Owner = str<PersonId | "">();
const WHOSE = { place: PlaceId, owner: Owner };
const ROW = { ...WHOSE, name: str(), print: str(), files: ConnectorFiles, by: Owner, since: EpochMs };
/** `owner`: whose it is alone, `""` for one let into a place. `by`: who said yes. */
export const WrittenRow = obj(ROW);
export type WrittenRow = Static<typeof WrittenRow>;
const WrittenTable = connectionsPlugin.table("connectors", {
	version: 1,
	columns: { ...ROW, files: json(ConnectorFiles, { version: 1 }) },
	key: ["place", "owner", "name"],
});

const State = oneOf("asked", "added", "declined", "unanswered");
const SUGGESTED = { line: CallId, session: str(), person: Owner, print: str(), state: State, at: EpochMs };
const Suggested = obj(SUGGESTED);
export type Suggested = Static<typeof Suggested>;
const SuggestedTable = connectionsPlugin.table("suggested", {
	version: 1,
	columns: { ...SUGGESTED, state: str<Suggested["state"]>() },
	key: ["line"],
	indexes: { by_session: ["session", "at"], by_person: ["person", "at"], by_at: ["at"] },
});
/** Pi's one switch: whether agents may suggest connectors. Off until an Admin of Pi turns it on. */
const Switch = obj({ name: str(), on: bool() });
const SwitchTable = connectionsPlugin.table("switches", {
	version: 1,
	columns: { name: str(), on: bool() },
	key: ["name"],
});
const SUGGEST = "suggest";

export const Written = connectionsPlugin.local("written", {
	version: 1,
	params: {},
	members: {
		connectors: queries(WrittenRow, { all: obj({}) }),
		switches: queries(Switch, { all: obj({}) }),
		isOn: method(obj({}), bool()),
		setOn: method(obj({ on: bool() })),
		/** Writes down that a person is asked, or why they aren't. */
		begin: method(obj({ line: CallId, session: str(), person: PersonId, print: str() }), oneOf("", "many", "again")),
		read: method(obj({ line: CallId }), union([Suggested, nul()])),
		/** Ends a question without a yes. */
		end: method(obj({ line: CallId, state: oneOf("declined", "unanswered") })),
		/** Takes a yes, once: whether it was still open. */
		add: method(obj({ line: CallId, row: WrittenRow }), oneOf("added", "over", "many")),
		/** Lets a copy into another place, or to another person. */
		put: method(WrittenRow),
		remove: method(obj({ ...WHOSE, name: str() })),
		clear: method(obj({ place: PlaceId })),
		forgetPerson: method(obj({ person: PersonId })),
		forgetSession: method(obj({ session: str() })),
	},
});

export function serveWritten(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Written, (_params, self) => {
		const connectors = self.table(WrittenTable);
		const suggested = self.table(SuggestedTable);
		const switches = self.table(SwitchTable);
		return {
			connectors: self.queries(
				connectors,
				{ map: (row) => row, reads: Object.keys(ROW) as (keyof WrittenRow)[] },
				{ all: (_all: Record<never, never>) => query(WrittenTable).orderBy((row) => row.name) },
			),
			switches: self.queries(
				switches,
				{ map: (row) => row, reads: ["name", "on"] },
				{ all: (_all: Record<never, never>) => query(SwitchTable).orderBy((row) => row.name) },
			),
			isOn: (_args, ctx) => self.tx(async (tx) => (await tx.get(switches, { name: SUGGEST }))?.on === true, ctx),
			setOn: ({ on }, ctx) =>
				self.tx(async (tx) => {
					tx.put(switches, { name: SUGGEST, on });
					return null;
				}, ctx),
			begin: ({ line, person, print, session }, ctx) =>
				self.tx(async (tx) => {
					const now = epochNow();
					const newest = async (of: "session" | "person", is: string) =>
						(
							await tx.page(
								suggested,
								query(SuggestedTable)
									.where((row) => eq(row[of], is))
									.orderBy((row) => row.at, "desc"),
								200,
							)
						).items;
					if ((await newest("person", person)).some((one) => one.print === print && one.state === "declined"))
						return "again";
					const vain = (await newest("session", session)).filter(
						({ at, state }) => state !== "added" && now - at < DAY,
					);
					if (vain.length >= MOST_IN_VAIN) return "many";
					tx.deleteWhere(suggested, (row) => lt(row.at, (now - KEPT) as EpochMs));
					tx.put(suggested, { line, session, person, print, state: "asked", at: now });
					return "";
				}, ctx),
			read: ({ line }, ctx) => self.tx(async (tx) => (await tx.get(suggested, { line })) ?? null, ctx),
			end: ({ line, state }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(suggested, { line });
					if (row?.state === "asked") tx.put(suggested, { ...row, state });
					return null;
				}, ctx),
			add: ({ line, row }, ctx) =>
				self.tx(async (tx) => {
					const open = await tx.get(suggested, { line });
					if (open?.state !== "asked") return "over";
					const { name, owner, place } = row;
					const all = (
						await tx.page(
							connectors,
							query(WrittenTable).where((one) => eq(one.owner, owner)),
							200,
						)
					).items;
					if (all.length >= MOST_CONNECTORS && !all.some((one) => one.place === place && one.name === name))
						return "many";
					tx.put(suggested, { ...open, state: "added" });
					tx.put(connectors, row);
					return "added";
				}, ctx),
			put: (row, ctx) =>
				self.tx(async (tx) => {
					tx.put(connectors, row);
					return null;
				}, ctx),
			remove: ({ name, owner, place }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(connectors, { place, owner, name });
					return null;
				}, ctx),
			clear: ({ place }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(connectors, (row) => eq(row.place, place));
					return null;
				}, ctx),
			forgetPerson: ({ person }, ctx) =>
				self.tx(async (tx) => {
					tx.deleteWhere(connectors, (row) => eq(row.owner, person));
					tx.updateWhere(connectors, (row) => eq(row.by, person), { by: "" });
					tx.deleteWhere(suggested, (row) => eq(row.person, person));
					return null;
				}, ctx),
			forgetSession: ({ session }, ctx) =>
				self.tx(async (tx) => {
					tx.updateWhere(suggested, (row) => eq(row.session, session), { session: "" });
					return null;
				}, ctx),
		};
	});
}

const read = new Map<string, Pack | undefined>();
/** One that is there, read again: `undefined` when a newer Pi no longer takes it. */
export function packIn({ files, print }: Pick<WrittenRow, "files" | "print">): Pack | undefined {
	if (!read.has(print)) {
		let pack: Pack | undefined;
		try {
			pack = readWritten(files);
		} catch {
			// It stays in the list, and does nothing.
		}
		read.set(print, pack);
	}
	return read.get(print);
}

export type Whose = { readonly place: PlaceId; readonly owner: PersonId | "" };
export const ofWhom = (rows: readonly WrittenRow[], { owner, place }: Whose): WrittenRow[] =>
	rows.filter((row) => row.place === place && row.owner === owner);

/** The packs for `whose` accounts: those every account has, which come first, and the ones these people let in. */
export function packsFor(
	known: ReadonlyMap<string, Pack>,
	rows: readonly WrittenRow[],
	whose: Whose,
): ReadonlyMap<string, Pack> {
	const mine = ofWhom(rows, whose);
	if (mine.length === 0) return known;
	const packs = new Map(known);
	for (const row of mine) {
		const pack = packIn(row);
		for (const key of pack ? packKeys(pack) : []) if (!packs.has(key)) packs.set(key, pack!);
	}
	return packs;
}
export { PERSONAL };
