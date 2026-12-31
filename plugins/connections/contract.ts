// The connections kind: one thing that holds the sign-ins to the services, and carries the agents' calls to them.
import {
	admin,
	arr,
	bool,
	editor,
	type IdOf,
	type JsonValue,
	lit,
	map,
	method,
	nul,
	obj,
	oneOf,
	opt,
	PersonId,
	type RequestId,
	type Schema,
	Server,
	SessionId,
	type Static,
	str,
	union,
	unknown,
	viewer,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { AttemptId, flowOf } from "@earendil-works/pi-roam/v1/auth";
import { About } from "./about.ts";
import { AccountId, CallId, Line, Who } from "./activity.ts";
import { Added, Found, Offer, PackService } from "./added.ts";
import { Suggestion, SuggestionRound, WrittenConnector } from "./connector.ts";
import { Mail } from "./mail.ts";
import { messages } from "./messages.ts";
import { Card, PackInfo, View } from "./pack.ts";
import { SIGN_IN_PROBLEMS } from "./problems.ts";
import { Rule, ToolGroup, ToolRule, WorkingKind } from "./rules.ts";
import { ProviderId, ServiceId } from "./services.ts";
import { connectionsPlugin } from "./stored.ts";

const Json = unknown() as Schema<JsonValue>;

export const ServiceTool = obj({
	name: str(),
	/** What an added service calls it for people. */
	title: opt(str()),
	description: str(),
	inputSchema: map(Json),
	/** Whether it only reads: for an added service, its server's word, unless its pack wants a question. */
	reads: bool(),
	/** What it does beyond reading, where a pack says so. */
	group: opt(ToolGroup),
	/** Off until a person switches it on. */
	off: opt(bool()),
	/** A mark of all the server and its pack say of the tool, `""` for a built-in service's. */
	mark: str(),
});
export type ServiceTool = Static<typeof ServiceTool>;

/** An app a person connected at a service that passes calls on to others, such as Executor. */
export const AppBehind = obj({
	id: str(),
	title: str(),
	/** Where its account goes, `""` while unknown: for its logo. */
	host: str(),
	/** Those of the service's tools that are the app's own. Without any, it is only reached with general ones. */
	tools: arr(str()),
	/** Whose accounts it uses there. Left out when the service didn't say. `again`: one has to sign in again there. */
	accounts: opt(arr(obj({ name: str(), again: bool() }))),
});
export type AppBehind = Static<typeof AppBehind>;

/** One account of a service, as those who may see it get it. */
export const Connection = obj({
	account: AccountId,
	service: ServiceId,
	/** The signed-in person's address, or the name Pi gave an account whose service says none. `""` while unknown. */
	name: str(),
	/** Whose it is alone, `""` for one shared with its place. */
	owner: str<PersonId | "">(),
	/** Who signed in, `""` when that isn't known. */
	by: str<PersonId | "">(),
	/** The one used for reading when nobody says which. */
	standard: bool(),
	/** Whether it was signed in with a key of its own, not the provider's one for all accounts. */
	ownKey: opt(bool()),
	/** `again`: the service no longer takes the sign-in. `unclaimed`: off until whoever signed in does so again. */
	status: oneOf("off", "connecting", "connected", "again", "failed", "unclaimed"),
	/** The service's own words when it failed, `""` for none. Never what it answered to a sign-in. */
	problem: str(),
	tools: arr(ServiceTool),
	/** What agents may do. What isn't named is refused. */
	rules: map(Rule),
	/** Rules for an added service's tools; a person is asked before each call of a tool without one. */
	toolRules: map(ToolRule),
	/** The service, when a person added it. */
	added: opt(Added),
	/** Whether the service lets Pi send. */
	sends: opt(bool()),
	/** The connector pack for its server. */
	pack: opt(PackInfo),
	/** The apps behind it, and the page where a person manages them. */
	apps: opt(obj({ page: str(), state: str<"reading" | "read" | "unread">(), all: arr(AppBehind) })),
});
export type Connection = Static<typeof Connection>;

export const Answers = obj({ inputResponses: map(map(unknown())), requestState: opt(str()) });
export type Answers = Static<typeof Answers>;

const Complete = obj({ kind: lit("complete"), result: map(unknown()) });
const INPUT = {
	kind: lit("input"),
	requests: map(obj({ method: str(), params: unknown() })),
	requestState: opt(str()),
};
/** What the service made of a call. */
export const ServiceRound = union([Complete, obj(INPUT)]);
export type ServiceRound = Static<typeof ServiceRound>;
/**
 * How far a call got. `ask`: a person has to allow it with a `ConsentRequest` for `line`; the same call then goes again
 * with `line` and that request as `approval`. `input`: the service asks something; the same call goes again with `line`
 * and the `answers`, or without them when nobody answered. `refused`: nothing was done; `others`: a personal account is
 * for chats its owner is alone in; `account`: only reading goes to the default account, anything else names one.
 * `unclear`: nobody knows whether the mail went out; never send it again without a person. For a mail, `ask` has it as
 * it will go out, and for any other call the card that shows it: they belong into the `ConsentRequest`. `view`: the
 * result as a person reads it, where the service's pack has one.
 */
export const CallRound = union([
	obj({ kind: lit("complete"), result: map(unknown()), view: opt(View) }),
	obj({ ...INPUT, line: CallId }),
	obj({ kind: lit("ask"), line: CallId, mail: opt(Mail), card: opt(Card), about: opt(About) }),
	obj({
		kind: lit("refused"),
		why: oneOf("rule", "declined", "unanswered", "others", "account", "changed"),
	}),
	obj({ kind: lit("unclear") }),
]);
export type CallRound = Static<typeof CallRound>;

const CALL = {
	service: ServiceId,
	/** Left out: the default one. */
	account: opt(AccountId),
	/** Nobody named `account`: it is the default one. */
	byDefault: opt(bool()),
	tool: str({ min: 1, max: 200 }),
	arguments: map(unknown()),
	answers: opt(Answers),
	line: opt(CallId),
	approval: opt(str<RequestId>()),
	/** The request the service's own question was answered in. */
	answeredIn: opt(str<RequestId>()),
	/**
	 * Who wrote in the calling session, by its worker's word: persons, and other sessions (`fromSession`). Anyone but the
	 * owner keeps a personal account out.
	 */
	authors: opt(arr(str())),
};
export const CallArgs = obj(CALL);
export type CallArgs = Static<typeof CallArgs>;

/** Who calls, as the log keeps it. `limits`: rules of the caller's own, which can only narrow the connection's. */
export const Caller = obj({ who: Who, id: str(), session: str(), limits: opt(map(Rule)) });
export type Caller = Static<typeof Caller>;

/** `client` asks for a provider's client even when Pi has one. `key` asks for an added service's key. `send` also asks to send. */
export const SignInMethod = oneOf("page", "client", "key", "send");
export type SignInMethod = Static<typeof SignInMethod>;

/**
 * A person's sign-in, from the press to its result, whatever becomes of the page it started on. Pi finishes it by
 * itself; the result stays until a page has shown it, the next one starts, or nobody looks for a while.
 */
export const SignInNow = obj({
	/** The sign-in's, or the account's for a service that needed none. */
	id: str(),
	/** The place's connections the account is for, both `""` for the person's own. */
	thing: str<ConnectionsId | "">(),
	workspace: str<WorkspaceId | "">(),
	service: ServiceId,
	/** The account it is for; left out for a new one until that is there. */
	account: opt(AccountId),
	/** Whether that account was there before. */
	again: bool(),
	sending: bool(),
	/** The address the person gave for a new account of a built-in service. */
	address: opt(str()),
	/** The service, when a person added it. */
	added: opt(Added),
	status: oneOf("working", "done", "failed"),
	/** Why it failed. */
	why: opt(oneOf(...SIGN_IN_PROBLEMS)),
});
export type SignInNow = Static<typeof SignInNow>;

const SESSION = "session:";
/** An author that is another session's agent. */
export const fromSession = (session: string) => `${SESSION}${session}`;
export const sessionIn = (author: string): SessionId | undefined =>
	author.startsWith(SESSION) ? (author.slice(SESSION.length) as SessionId) : undefined;

/** What someone who manages accounts can do, their own and a place's alike. */
const MANAGE = {
	/** Allow is for tools the server says only read, as they are now. */
	setToolRule: method(obj({ account: AccountId, tools: arr(str(), { max: 1000 }), rule: Rule }), nul()),
	/** Asks the directory, which sees the words. Fails when it can't be reached. */
	search: method(obj({ words: str({ min: 1, max: 100 }) }), arr(Found)),
	/** Asks the server itself what signing in to it takes. `pack`: for one used through that pack's actions.
	 * `name`: what the person calls it. */
	look: method(
		obj({ url: str({ max: 2000 }), found: opt(Found), pack: opt(str({ max: 64 })), name: opt(str({ max: 80 })) }),
		Offer,
	),
	/** Adds a service that needs no sign-in. One that is there already stays the only one. */
	add: method(Added, AccountId),
	setRule: method(obj({ account: AccountId, kind: WorkingKind, rule: Rule }), nul()),
	setStandard: method(obj({ account: AccountId }), nul()),
	/**
	 * `account`: the one to sign in to again; left out, a new one, of the service `added` when it isn't built in. Such a
	 * service doesn't say whose account it is: when one is there already, a new one needs `another`, the person's word
	 * that it is one. `address`: whose account of a built-in service it will be. It decides which client Pi signs in with:
	 * one the person gave for that address before, else the provider's one for all accounts. A new client is for this
	 * account alone, or with `everyone` for all accounts from then on. Pi finishes the sign-in by itself (`Mine.signIn`).
	 */
	startSignIn: method(
		obj({
			service: ServiceId,
			account: opt(AccountId),
			added: opt(Added),
			another: opt(bool()),
			address: opt(str({ max: 320 })),
			everyone: opt(bool()),
			method: SignInMethod,
		}),
		AttemptId,
	),
	/** Takes the account out, with its sign-in, rules and activity. */
	disconnect: method(obj({ account: AccountId }), nul()),
	reconnect: method(obj({ account: AccountId }), nul()),
};
/** What agents hold: the accounts they may use here, a place's and a person's own. */
export const Accounts = connectionsPlugin.interface("accounts", {
	version: 1,
	state: {
		connections: arr(Connection),
		/** Someone who can open this chat has accounts of their own, shut out because they are not alone in it. */
		shut: bool(),
		/** Whether agents may suggest connectors here. */
		suggests: bool(),
	},
	methods: {
		call: method(CallArgs, CallRound),
		/** Shows the person a connector an agent wrote, and adds it for them alone once they said yes. */
		suggest: method(Suggestion, SuggestionRound),
		/** The text of a skill from a connected service's pack. */
		skill: method(obj({ id: str({ max: 200 }) }), str()),
	},
	ticks: {
		read: { label: messages.message("tickRead"), gives: ["connections"], atLeast: viewer },
		use: {
			label: messages.message("tickUse"),
			for: "agents",
			gives: ["read", "shut", "suggests", "call", "skill", "suggest"],
			atLeast: viewer,
		},
	},
});

/** The accounts shared with a place. */
export const ConnectionsKind = connectionsPlugin.thing("list", {
	implements: Accounts,
	version: 1,
	make: { atLeast: { people: editor, agents: admin } },
	state: {
		/** The providers a sign-in goes straight to: Pi or this person has a client there. */
		clients: arr(ProviderId),
		/** The log, the newest line first. */
		activity: arr(Line),
	},
	methods: {
		...MANAGE,
		/** Makes a shared account the caller's own again. Only whoever signed in can; the others' use ends at once. */
		takeBack: method(obj({ account: AccountId }), nul()),
	},
	ticks: {
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: [
				"read",
				"clients",
				"activity",
				"setToolRule",
				"search",
				"look",
				"add",
				"setRule",
				"setStandard",
				"startSignIn",
				"disconnect",
				"reconnect",
				"takeBack",
			],
			atLeast: editor,
		},
	},
});
export type ConnectionsId = IdOf<typeof ConnectionsKind>;

/** What a place's list calls the page with everything. Pi keeps a name as one text for all languages. */
export const PERSONAL_NAME = "Connections";
/** Everybody's own accounts: one thing in Pi, which gives a session's agents those of the one person in it. */
export const PersonalKind = connectionsPlugin.thing("personal", {
	implements: Accounts,
	version: 1,
	state: {
		/** Whether agents may suggest connectors on this Pi. */
		suggesting: bool(),
	},
	methods: { setSuggesting: method(obj({ on: bool() }), nul()) },
	ticks: {
		manage: {
			label: messages.message("tickManage"),
			for: "people",
			gives: ["suggesting", "setSuggesting"],
			atLeast: admin,
		},
	},
	seed: { name: PERSONAL_NAME, input: {} },
});
export type PersonalId = IdOf<typeof PersonalKind>;

/** The signed-in person's own accounts, for them alone. */
export const Mine = connectionsPlugin.remote("mine", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: {
		/** What their sign-ins are for (`CredentialSignIn`). `""` while Pi makes it. */
		thing: str<PersonalId | "">(),
		connections: arr(Connection),
		clients: arr(ProviderId),
		/** The addresses they can sign in with at a provider without giving a client again. */
		keys: arr(obj({ provider: ProviderId, address: str() })),
		activity: arr(Line),
		/** The services that are used through a pack's actions. */
		services: arr(PackService),
		/** The connectors an agent wrote and they added. */
		written: arr(WrittenConnector),
		/** Whether agents may suggest connectors on this Pi. */
		suggesting: bool(),
		/** Their sign-in, here or in a place. */
		signIn: union([SignInNow, nul()]),
	},
	methods: {
		...MANAGE,
		/** A page has shown how the sign-in `id` ended. */
		seen: method(obj({ id: str() }), nul()),
		/** Takes a connector an agent wrote out. Refused while an account of theirs uses it. */
		removeConnector: method(obj({ name: str({ max: 200 }) }), nul()),
		/** Gives an account to a place, to whose connections the person must have Edit. `everyone` is their yes to that. One
		 * used through a connector an agent wrote takes that along, so only an Admin of the place can. */
		share: method(
			obj({ account: AccountId, workspace: WorkspaceId, thing: str<ConnectionsId>(), everyone: lit(true) }),
			nul(),
		),
	},
});

/** Whether a session is the caller's alone, so that their own accounts work in it. */
export const OwnChat = connectionsPlugin.remote("own-chat", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { own: bool() },
});

/**
 * The way to a connected service for other plugins' server code: the same rules, questions and log as for an agent, and
 * only for accounts shared with a place. The calling plugin checks first that whoever it acts for may use this connections thing.
 */
export const Calls = connectionsPlugin.local("calls", {
	version: 1,
	params: { connections: str<ConnectionsId>() },
	members: { call: method(obj({ by: Caller, call: CallArgs }), CallRound) },
});

export const CONNECT_FLOW = flowOf(ConnectionsKind);
