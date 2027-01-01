// What a session's worker tells the server, and what it has told already.
import { arr, int, method, nul, nullable, obj, opt, Server, type Static, str } from "@earendil-works/pi-roam/v1";
import { Kind } from "./contract.ts";
import { frictionPlugin } from "./plugin.ts";

const At = int({ min: 0 });

/** One time something got in the way. `known`: the problem it is one more of, by its id. */
export const Sighting = obj({
	kind: Kind,
	subject: str({ min: 1, max: 200 }),
	detail: str({ max: 300 }),
	entry: At,
	at: At,
	known: opt(str({ max: 300 })),
});
export type Sighting = Static<typeof Sighting>;

/** A problem from a person's words, for the model to match the next ones with. */
export const Known = obj({ id: str({ max: 300 }), subject: str({ max: 200 }) });
export type Known = Static<typeof Known>;

export const Reports = frictionPlugin.remote("reports", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ session: str() }),
	state: {},
	methods: {
		/** The entry after the last one read in `conversation`; `null` before the first report. */
		next: method(obj({ conversation: str({ max: 100 }) }), nullable(At)),
		known: method(obj({}), arr(Known)),
		report: method(
			obj({
				conversation: str({ max: 100 }),
				next: At,
				seen: arr(Sighting, { max: 500 }),
				/** Why people's words weren't checked; `null` once they were. Left out where there were none. */
				unchecked: opt(nullable(str({ max: 300 }))),
			}),
			nul(),
		),
	},
});
