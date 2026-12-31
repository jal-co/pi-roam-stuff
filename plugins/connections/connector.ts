// A connector an agent of Pi wrote: what a person sees of it before they say yes, and the question itself. Everything in
// it is an agent's word: Pi's server reads the files, and says here what they would do.
import {
	arr,
	bool,
	EpochMs,
	editor,
	invalid,
	type JsonValue,
	lit,
	map,
	obj,
	oneOf,
	opt,
	type RequestId,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { CallId } from "./activity.ts";
import { same } from "./requests.ts";
import { connectionsPlugin } from "./stored.ts";

/** A connector's files by their path in it (`docs/connector-packs.md`). */
export const ConnectorFiles = map(str());
export type ConnectorFiles = Static<typeof ConnectorFiles>;

const Action = obj({
	name: str(),
	/** What the connector says it does. */
	title: str(),
	/** What Pi would send: the method and the path, and what always goes along. */
	how: str(),
	/** For a change of a connector that is there. */
	news: opt(oneOf("new", "changed")),
});
export type ReviewAction = Static<typeof Action>;

/** What a connector would do, as Pi's server read it from the files. */
export const Review = obj({
	name: str(),
	title: str(),
	about: str(),
	/** The person has it already, and this takes its place. */
	change: bool(),
	/** The one server its calls go to, `""` where the person types an address of their own. */
	server: str(),
	/** `service`: the server says itself how one signs in. */
	signIn: oneOf("none", "key", "app", "service"),
	/** Where a login or a key is typed or handed over, besides the server, and where its results may link to. */
	hosts: arr(obj({ what: oneOf("authorize", "token", "console", "links"), host: str() })),
	/** What it asks for at the sign-in. */
	scopes: arr(str()),
	/** Fixed headers of every call. */
	headers: arr(str()),
	/** The server lists its actions itself, once it is connected. */
	listed: bool(),
	reads: arr(Action),
	/** Off until the person switches them on. */
	changes: arr(Action),
	sends: arr(Action),
	/** Never run. */
	never: arr(Action),
	/** Actions the one before had. */
	gone: arr(str()),
	/** What agents read before they work with it. */
	skills: arr(obj({ name: str(), text: str() })),
});
export type Review = Static<typeof Review>;

/** One a person added. */
export const WrittenConnector = obj({
	name: str(),
	since: EpochMs,
	/** An account of theirs uses it: it can't be removed before that. */
	used: bool(),
	files: ConnectorFiles,
	review: Review,
});
export type WrittenConnector = Static<typeof WrittenConnector>;

const SHOWN = { line: CallId, files: ConnectorFiles, review: Review };
export const Suggestion = obj({
	files: ConnectorFiles,
	line: opt(CallId),
	/** The request a person was asked in. */
	approval: opt(str<RequestId>()),
});
export type Suggestion = Static<typeof Suggestion>;
/**
 * How far a suggestion got. `unfit`: what is wrong with the files, in words for the agent. `refused`: `off`: an admin
 * hasn't switched this on; `others`: the chat isn't one person's alone; `many`: enough was suggested in this chat;
 * `again`: the person said no to the very same; `changed`: something else is there now than they were shown.
 */
export const SuggestionRound = union([
	obj({ kind: lit("unfit"), why: str() }),
	obj({ kind: lit("ask"), line: CallId, review: Review, person: str() }),
	obj({
		kind: lit("refused"),
		why: oneOf("off", "others", "many", "again", "changed", "declined", "unanswered"),
	}),
	obj({ kind: lit("added"), title: str(), change: bool() }),
]);
export type SuggestionRound = Static<typeof SuggestionRound>;

const Input = obj(SHOWN);
export type ConnectorInput = Static<typeof Input>;
/** A yes names everything that was shown. */
const Answer = obj({ yes: Input });
export type ConnectorAnswer = Static<typeof Answer>;

/** Asked of the one person whose chat it is. There is no lasting yes: each connector and each change has its own. */
export const ConnectorRequest = connectionsPlugin.request("connector", {
	version: 1,
	input: Input,
	answer: Answer,
	raisedBy: "agents",
	workerRaise: true,
	// The waiting call learns the answer itself.
	notice: false,
	answeredBy: { atLeast: editor },
	title: "Connections",
	describe: ({ review: { change, title } }) =>
		change ? `Your agent wants to change the connector ${title}` : `Your agent wants to add the connector ${title}`,
	waiting: "Waiting for an answer",
	validateAnswer: (input, { yes }) => {
		if (same(yes) !== same(input as unknown as JsonValue))
			throw invalid("args", "connections: this answer belongs to another connector");
	},
});
