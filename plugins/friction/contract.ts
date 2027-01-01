import { arr, int, method, nul, nullable, obj, oneOf, Server, type Static, str, viewer } from "@earendil-works/pi-roam/v1";
import { messages } from "./messages.ts";
import { frictionPlugin } from "./plugin.ts";

/** The page's place in the coding app, one per Pi. It holds nothing: the page reads `Log`. */
export const FrictionKind = frictionPlugin.thing("page", {
	version: 1,
	input: obj({}),
	ticks: { open: { label: messages.message("open"), for: "people", gives: [], atLeast: viewer } },
	seed: { name: "Friction", input: {} },
});
export const FrictionView = frictionPlugin.view("log");

/**
 * The last four are as a model read them, from a person's words or looking back at a whole chat (`retro`); the others are
 * calls that failed.
 */
export const Kind = oneOf("blocked", "hung", "missing-command", "missing-tool", "wrong-arguments", "missing-file", "same-failure", "corrected", "repeated", "needless", "retro");
export type Kind = Static<typeof Kind>;
export const judged = (kind: Kind) => kind === "corrected" || kind === "repeated" || kind === "needless" || kind === "retro";

/** The subject of a command that hung in a loop of its own, waiting for something. */
export const WAITING = "waiting";

export const Status = oneOf("open", "queued", "dismissed");
export type Status = Static<typeof Status>;

const Count = int({ min: 0 });
export const Problem = obj({
	id: str({ max: 300 }),
	kind: Kind,
	/** The gate, program, tool or file it is about, or the whole problem in the model's words. */
	subject: str({ max: 200 }),
	times: Count,
	chats: Count,
	lastAt: Count,
	status: Status,
	/** How often it came up since it was queued or dismissed. */
	since: Count,
});
export type Problem = Static<typeof Problem>;

export const Example = obj({ session: str({ max: 100 }), detail: str({ max: 1_000 }), at: Count });
export type Example = Static<typeof Example>;

const Id = obj({ id: str({ max: 300 }) });

/** For the Pi's owners only: it quotes Private chats too. */
export const Log = frictionPlugin.remote("log", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({}),
	state: {
		/** What came up often enough to matter, the most widespread first. */
		problems: arr(Problem),
		/** Why people's words aren't being checked. */
		unchecked: nullable(str({ max: 300 })),
	},
	methods: {
		/** The newest times it came up, one a chat. */
		examples: method(Id, arr(Example)),
		settle: method(obj({ id: str({ max: 300 }), status: Status }), nul()),
	},
});
