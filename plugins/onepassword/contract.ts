// What the page and a session's worker ask of the server, and the question a person answers. A value leaves the server
// in one place only: `Use.take`, to the session's own worker, for the command a person allowed.
import {
	admin,
	arr,
	bool,
	EpochMs,
	first,
	type IdOf,
	method,
	nul,
	obj,
	oneOf,
	opt,
	participant,
	type RequestId,
	Server,
	SessionId,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { onePasswordPlugin } from "./plugin.ts";

/** Holds the service account's token, which goes with it. It has no page. The agents' tools are named after it. */
export const AccountKind = onePasswordPlugin.thing("item", { version: 1, ticks: {}, input: obj({}) });
export type AccountId = IdOf<typeof AccountKind>;
export const AccountId = str<AccountId>();

/** The Secrets page's place in the coding app, one per Pi. It holds nothing: `Page` below answers only the owner. */
export const SecretsKind = onePasswordPlugin.thing("secrets", {
	version: 1,
	input: obj({}),
	ticks: { open: { label: messages.message("openPage"), for: "people", gives: [], atLeast: admin } },
	seed: { name: "Secrets", input: {} },
});
export const SecretsView = onePasswordPlugin.view("secrets");

/** 1Password's ids: never read as an option of `op`. */
const OpId = str({ pattern: "^[A-Za-z0-9]{10,64}$" });
const Text = str({ max: 500 });

export const ItemRef = obj({ vault: OpId, item: OpId });
export type ItemRef = Static<typeof ItemRef>;

export const ItemRow = obj({ vault: OpId, item: OpId, title: Text, vaultName: Text, category: Text });
export type ItemRow = Static<typeof ItemRow>;

/** An item as the owner's page has it, with when it was made: two can have one name. */
export const PageItem = obj({ vault: OpId, item: OpId, title: Text, vaultName: Text, category: Text, added: Text });
export type PageItem = Static<typeof PageItem>;

/** A part of an item: its name and what it is, never its value. */
export const FieldRow = obj({ id: Text, label: Text, kind: oneOf("secret", "code", "text") });
export type FieldRow = Static<typeof FieldRow>;

/** An item an agent named (its id or title), a field of it, and the environment variable its value goes in. */
export const Wanted = obj({
	item: str({ min: 1, max: 500 }),
	field: opt(str({ min: 1, max: 500 })),
	env: str({ pattern: "^[A-Za-z_][A-Za-z0-9_]{0,99}$" }),
});
export type Wanted = Static<typeof Wanted>;

export const COMMAND_MAX = 20_000;
const Command = str({ min: 1, max: COMMAND_MAX });
const WantedList = arr(Wanted, { min: 1, max: 10 });

export const HowLong = oneOf("once", "chat", "always");
export type HowLong = Static<typeof HowLong>;

export const UseItem = onePasswordPlugin.request("use", {
	version: 1,
	input: obj({ items: arr(ItemRow), command: Command, reason: str({ max: 1000 }) }),
	answer: obj({ allow: HowLong }),
	resolve: first(),
	answeredBy: { atLeast: participant },
	raisedBy: "agents",
	workerRaise: true,
	// The parked call learns the answer itself, so it starts no turn of its own.
	notice: false,
	title: messages.message("askTitle"),
	describe: ({ items }) => items.map(({ title }) => title).join(", ").slice(0, 200),
	waiting: "Waiting for a person to allow the secret",
});

/** The person's answer. The page gives it here, not to the request: only the owner's counts, and it is kept first. */
export const Allow = onePasswordPlugin.remote("allow", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: { allow: method(obj({ request: str<RequestId>(), how: HowLong })) },
});

export const Use = onePasswordPlugin.remote("use-items", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		search: method(obj({ query: str({ max: 200 }) }), arr(ItemRow)),
		fields: method(obj({ item: str({ min: 1, max: 500 }) }), obj({ item: ItemRow, fields: arr(FieldRow) })),
		/** The items of `wanted` a person has yet to allow for this command. */
		missing: method(obj({ wanted: WantedList, command: Command }), arr(ItemRow)),
		/** The values, in the order asked. What was allowed once is used up. */
		take: method(obj({ wanted: WantedList, command: Command }), arr(str())),
		/** Whether agents have to ask, so that `op` in a command is refused. */
		askFirst: method(obj({}), bool()),
	},
});

export const Trouble = oneOf("noOp", "signedOut", "offline");
export type Trouble = Static<typeof Trouble>;

export const PageState = obj({
	trouble: union([Trouble, nul()]),
	/** Whether the sign-in was made on the page; otherwise the server's environment has it. */
	own: bool(),
	askFirst: bool(),
	items: arr(PageItem),
	always: arr(obj({ vault: OpId, item: OpId, title: Text, vaultName: Text, at: EpochMs })),
});
export type PageState = Static<typeof PageState>;

/** The owner's page and the picker. */
export const Page = onePasswordPlugin.remote("page", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	methods: {
		read: method(obj({ fresh: bool() }), PageState),
		signIn: method(obj({ token: str({ min: 1, max: 5000 }) }), PageState),
		signOut: method(obj({}), PageState),
		setAskFirst: method(obj({ on: bool() }), PageState),
		setAlways: method(obj({ ref: ItemRef, on: bool() }), PageState),
		fields: method(ItemRef, arr(FieldRow)),
	},
});
