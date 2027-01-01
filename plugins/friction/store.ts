// The log: each time something got in the way, and the problems they add up to. It checks no caller: `server.ts` does.
import {
	arr,
	eq,
	type FacetHost,
	int,
	lt,
	method,
	nul,
	nullable,
	obj,
	type PiRoamPrincipal,
	query,
	type Static,
	str,
} from "@earendil-works/pi-roam/v1";
import { Example, judged, type Kind, Problem, Status } from "./contract.ts";
import { Known, Sighting } from "./own.ts";
import { frictionPlugin } from "./plugin.ts";

const DAY = 86_400_000;
/** Older times no longer count. */
const KEPT = 30 * DAY;
/** At most this many times of one problem are counted. */
const COUNTED = 500;
const SHOWN = 200;
const KNOWN = 60;
const EXAMPLES = 8;

const Sightings = frictionPlugin.table("sightings", {
	version: 1,
	columns: { problem: str(), session: str(), entry: int(), at: int(), detail: str() },
	key: ["problem", "session", "entry"],
	indexes: { by_time: ["at", "problem", "session", "entry"], by_session: ["session", "problem", "entry"] },
});

const Problems = frictionPlugin.table("problems", {
	version: 1,
	columns: {
		id: str(),
		kind: str<Kind>(),
		subject: str(),
		times: int(),
		chats: int(),
		lastAt: int(),
		status: str<Status>(),
		settledAt: int(),
		since: int(),
		/** It came up often enough to show. */
		shown: int(),
	},
	key: ["id"],
	indexes: { by_shown: ["shown", "chats", "id"] },
});

/** Up to where each conversation was read. */
const Read = frictionPlugin.table("read", {
	version: 1,
	columns: { session: str(), conversation: str(), next: int() },
	key: ["session", "conversation"],
});

const Place = { session: str(), conversation: str() };

export const Store = frictionPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		problems: arr(Problem),
		unchecked: nullable(str()),
		next: method(obj(Place), nullable(int())),
		known: method(obj({}), arr(Known)),
		/** Adds what came up in a chat, apart from what was read of its conversations. */
		add: method(obj({ session: str(), seen: arr(Sighting) }), nul()),
		report: method(obj({ ...Place, next: int(), seen: arr(Sighting) }), nul()),
		noteUnchecked: method(obj({ why: nullable(str()) }), nul()),
		examples: method(obj({ id: str() }), arr(Example)),
		settle: method(obj({ id: str(), status: Status }), nul()),
		forget: method(obj({ session: str() }), nul()),
	},
});

/** A problem's id: the same cause, the same row. */
const idOf = ({ kind, subject, known }: Static<typeof Sighting>) => known ?? `${judged(kind) ? "said" : kind}:${subject.toLowerCase()}`;
/** One red call is no pattern. What a person had to say counts from the first time. */
const matters = (kind: Kind, times: number, chats: number) => times > 0 && (judged(kind) || chats >= 2 || times >= 3);

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(Store, (_params, self) => {
		const sightings = self.table(Sightings);
		const problems = self.table(Problems);
		const read = self.table(Read);
		const unchecked = self.writable<string | null>(null);
		type Tx = Parameters<Parameters<typeof self.tx>[0]>[0];
		type Row = Static<typeof Problem> & { readonly settledAt: number; readonly shown: number };

		const ofProblem = (id: string) => query(Sightings).where((c) => eq(c.problem, id));
		/** Counts problem `id` again from its times, so that no count drifts. One nobody settled goes with its last time. */
		const count = async (tx: Tx, id: string, made?: Pick<Row, "kind" | "subject">) => {
			const before = await tx.get(problems, { id });
			const row = before ?? (made && { id, ...made, status: "open" as const, settledAt: 0 });
			if (row === undefined) return;
			const { items } = await tx.page(sightings, ofProblem(id), COUNTED);
			if (items.length === 0 && row.status === "open") {
				tx.deleteWhere(problems, (c) => eq(c.id, id));
				return;
			}
			const chats = new Set(items.map(({ session }) => session)).size;
			tx.put(problems, {
				id,
				kind: row.kind,
				subject: row.subject,
				status: row.status,
				settledAt: row.settledAt,
				times: items.length,
				chats,
				lastAt: items.reduce((last, { at }) => Math.max(last, at), 0),
				since: row.status === "open" ? 0 : items.filter(({ at }) => at > row.settledAt).length,
				shown: matters(row.kind, items.length, chats) || row.status !== "open" ? 1 : 0,
			});
		};

		const rows = self.queries(
			problems,
			{ map: ({ settledAt: _settledAt, shown: _shown, ...problem }) => problem },
			{
				shown: [
					obj({}),
					() =>
						query(Problems)
							.where((c) => eq(c.shown, 1))
							.orderBy((c) => c.chats, "desc"),
				],
			},
		);
		const add = async ({ session, seen }: { readonly session: string; readonly seen: readonly Static<typeof Sighting>[] }, ctx: Parameters<typeof self.tx>[1]) => {
			const since = Date.now() - KEPT;
			const fresh = seen.filter(({ at }) => at > since);
			const old = await self.tx(async (tx) => {
				const { items } = await tx.page(sightings, query(Sightings).where((c) => lt(c.at, since)), COUNTED);
				for (const { problem, session: of, entry } of items) tx.delete(sightings, { problem, session: of, entry });
				for (const each of fresh) tx.put(sightings, { problem: idOf(each), session, entry: each.entry, at: each.at, detail: each.detail });
				return items.map(({ problem }) => problem);
			}, ctx);
			// A transaction's pages don't show what it wrote, so the counting has one of its own.
			const made = new Map(fresh.map((each) => [idOf(each), each]));
			return self.tx(async (tx) => {
				for (const problem of new Set([...made.keys(), ...old])) await count(tx, problem, made.get(problem));
				return null;
			}, ctx);
		};
		return {
			problems: self.derive([self.liveQuery(rows.shown, {}, { first: SHOWN })], ([{ rows: all }]) => all.toSorted((a, b) => b.chats - a.chats || b.times - a.times || b.lastAt - a.lastAt)),
			unchecked: self.derive([unchecked], ([why]) => why),
			next: (place, ctx) => self.tx(async (tx) => (await tx.get(read, place))?.next ?? null, ctx),
			known: (_args, ctx) =>
				self.tx(async (tx) => {
					const { items } = await tx.page(problems, query(Problems).where((c) => eq(c.shown, 1)).orderBy((c) => c.chats, "desc"), SHOWN);
					return items.filter(({ kind }) => judged(kind)).slice(0, KNOWN).map(({ id, subject }) => ({ id, subject }));
				}, ctx),
			add,
			report: async ({ session, conversation, next, seen }, ctx) => {
				await add({ session, seen }, ctx);
				// Kept last: a report cut short is sent again, and writes the same rows.
				return self.tx(async (tx) => {
					tx.put(read, { session, conversation, next });
					return null;
				}, ctx);
			},
			noteUnchecked: async ({ why }) => {
				unchecked.set(why);
				return null;
			},
			examples: ({ id }, ctx) =>
				self.tx(async (tx) => {
					const { items } = await tx.page(sightings, ofProblem(id), COUNTED);
					const newest = new Map<string, Static<typeof Example>>();
					for (const { session, detail, at } of items.toSorted((a, b) => b.at - a.at)) if (!newest.has(session)) newest.set(session, { session, detail, at });
					return [...newest.values()].slice(0, EXAMPLES);
				}, ctx),
			settle: ({ id, status }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(problems, { id });
					if (row !== undefined) tx.put(problems, { ...row, status, settledAt: Date.now(), since: 0 });
					return null;
				}, ctx),
			forget: async ({ session }, ctx) => {
				const touched = await self.tx(async (tx) => {
					const { items } = await tx.page(sightings, query(Sightings).where((c) => eq(c.session, session)), 5_000);
					tx.deleteWhere(sightings, (c) => eq(c.session, session));
					tx.deleteWhere(read, (c) => eq(c.session, session));
					return [...new Set(items.map(({ problem }) => problem))];
				}, ctx);
				for (const id of touched) await self.tx(async (tx) => (await count(tx, id), null), ctx);
				return null;
			},
		};
	});
}
