// The one way a connector an agent wrote gets in: the switch is on, the files hold, the one person whose chat it is saw
// what it does and said yes to exactly that. Whatever goes wrong before, nothing is added.
import {
	type Ctx,
	epochNow,
	invalid,
	type PersonId,
	type PiRoamPrincipal,
	type SessionId,
	uuidv7,
} from "@earendil-works/pi-roam/v1";
import { RequestOutcomeOf } from "@earendil-works/pi-roam/v1/server";
import type { AccountId, CallId } from "../activity.ts";
import type { Review, Suggestion, SuggestionRound } from "../connector.ts";
import { same } from "../requests.ts";
import { Alone } from "./alone.ts";
import { type AccountRow, Book, PERSONAL } from "./book.ts";
import { type Pack, packFor, Unfit } from "./packs.ts";
import {
	offAgain,
	packIn,
	packsFor,
	printOf,
	readWritten,
	reviewOf,
	sameAddresses,
	takenBy,
	type Whose,
	Written,
	type WrittenRow,
} from "./written.ts";

type Context = Ctx<PiRoamPrincipal>;
type Known = ReadonlyMap<string, Pack>;

export const connectorsNow = async (ctx: Context): Promise<WrittenRow[]> =>
	(await (await ctx.get(Written, {})).connectors.all.page({}, 5000, ctx)).items;

/** The accounts of `whose` that use the connector `name`. */
export function usedBy(
	accounts: readonly AccountRow[],
	known: Known,
	rows: readonly WrittenRow[],
	whose: Whose,
	name: string,
): AccountRow[] {
	const packs = packsFor(known, rows, whose);
	return accounts.filter(
		({ added, owner, place }) =>
			place === whose.place && owner === whose.owner && added && packFor(packs, added)?.name === name,
	);
}

export const accountsNow = async (ctx: Context): Promise<AccountRow[]> =>
	(await (await ctx.get(Book, {})).accounts.all.page({}, 5000, ctx)).items;

/** What a version changes is off again for the accounts that use the one before. */
export async function switchOff(accounts: readonly AccountRow[], pack: Pack, ctx: Context): Promise<void> {
	const book = await ctx.get(Book, {});
	for (const { account, toolRules } of accounts) {
		const off = offAgain(pack, toolRules);
		if (Object.keys(off).length > 0) await book.setRules({ account: account as AccountId, toolRules: off }, ctx);
	}
}

type Read = { readonly pack: Pack; readonly review: Review };

/** The connector in the files, beside what `person` has. Throws `Unfit` with what is wrong. */
function looked(files: Suggestion["files"], person: PersonId, rows: readonly WrittenRow[], known: Known): Read {
	const pack = readWritten(files);
	const taken = takenBy(pack, known);
	if (taken) throw new Unfit(taken);
	const mine = rows.filter(({ owner, place }) => place === PERSONAL && owner === person);
	const old = mine.find(({ name }) => name === pack.name);
	const before = old && packIn(old);
	if (old?.print === pack.written) throw new Unfit("the person has this very connector already");
	// Its accounts' keys would go to addresses nobody can compare any more.
	if (old && !before) throw new Unfit("the person has a connector of this name that Pi can't read: use another name");
	if (before && !sameAddresses(before, pack))
		throw new Unfit(
			"a change can't move the server, the sign-in or the key to another address: give it a name of its own",
		);
	const other = mine.find(
		(row) => row.name !== pack.name && packIn(row)?.hosts.some((host) => pack.hosts.includes(host)),
	);
	if (other) throw new Unfit(`the person has a connector for this server already: ${other.name}. Change that one`);
	return { pack, review: reviewOf(files, pack, before) };
}

export async function suggest(
	{ approval, files, line }: Suggestion,
	session: SessionId,
	known: Known,
	ctx: Context,
): Promise<SuggestionRound> {
	const written = await ctx.get(Written, {});
	const over = async (why: "declined" | "unanswered" | "changed" | "off" | "others"): Promise<SuggestionRound> => {
		if (line) await written.end({ line, state: why === "declined" ? why : "unanswered" }, ctx);
		return { kind: "refused", why };
	};
	const open = line ? await written.read({ line }, ctx) : undefined;
	const print = printOf(files);
	if (line && (!open || open.session !== session || open.print !== print))
		throw invalid("args", "connections: this answer belongs to another connector");
	// Cut off after the yes, by a restart for one: it is there.
	if (open?.state === "added") return { kind: "added", title: readWritten(files).title, change: false };
	if (open && open.state !== "asked") return { kind: "refused", why: open.state };
	if (!(await written.isOn({}, ctx))) return over("off");
	const person = await (await ctx.get(Alone, { session })).now({}, ctx);
	if (person === "" || (open && open.person !== person)) return over("others");
	const rows = await connectorsNow(ctx);
	let read: Read;
	try {
		read = looked(files, person, rows, known);
	} catch (error) {
		if (!(error instanceof Unfit)) throw error;
		return line ? over("changed") : { kind: "unfit", why: error.message };
	}
	const { pack, review } = read;
	if (!open || !line) {
		const fresh = uuidv7() as CallId;
		const why = await written.begin({ line: fresh, session, person, print }, ctx);
		return why ? { kind: "refused", why } : { kind: "ask", line: fresh, review, person };
	}
	const settled = approval ? (await ctx.get(RequestOutcomeOf, { request: approval })).outcome.value : undefined;
	if (!settled || settled.kind === "open") return { kind: "ask", line, review, person };
	if (settled.kind === "declined") return over("declined");
	if (settled.kind !== "resolved") return over("unanswered");
	const { answers, result } = settled;
	if (answers.length === 0 || !answers.every((one) => one.person === person)) return over("unanswered");
	// They said yes to what they saw: it has to be what would be added now.
	if (same(result) !== same({ yes: { line, files, review } })) return over("changed");
	const whose = { place: PERSONAL, owner: person } as const;
	if (review.change) await switchOff(usedBy(await accountsNow(ctx), known, rows, whose, pack.name), pack, ctx);
	const row = { ...whose, name: pack.name, print, files, by: person, since: epochNow() };
	const added = await written.add({ line, row }, ctx);
	if (added === "over") return { kind: "refused", why: "unanswered" };
	if (added === "many") return { kind: "refused", why: "many" };
	return { kind: "added", title: pack.title, change: review.change };
}
