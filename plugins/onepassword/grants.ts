// Which items a session may use for a command, from what a person allowed.
import type { EpochMs, SessionId } from "@earendil-works/pi-roam/v1";
import type { HowLong, ItemRef, ItemRow } from "./contract.ts";
import type { Kept } from "./own.server.ts";

/** A yes for once that no command used by then is gone. */
const ONCE_MS = 60 * 60_000;
const CHATS_MAX = 1_000;

type Draft = { -readonly [K in keyof Kept]: Kept[K] };

export const same = (a: ItemRef, b: ItemRef) => a.item === b.item && a.vault === b.vault;

const standing = (kept: Kept, session: SessionId, ref: ItemRef) =>
	kept.always.some((each) => same(each, ref)) || kept.chats.some((each) => each.session === session && same(each, ref));

const onceFor = (kept: Kept, session: SessionId, command: string, refs: readonly ItemRef[], now: EpochMs) =>
	kept.once.findIndex(
		(each) =>
			each.session === session &&
			each.command === command &&
			now - each.at < ONCE_MS &&
			refs.every((ref) => each.items.some((item) => same(item, ref))),
	);

/** The items a person has yet to allow for `command`. */
export function missingOf<T extends ItemRef>(kept: Kept, session: SessionId, command: string, refs: readonly T[], now: EpochMs): T[] {
	const asked = refs.filter((ref, at) => !standing(kept, session, ref) && refs.findIndex((each) => same(each, ref)) === at);
	return asked.length === 0 || onceFor(kept, session, command, asked, now) >= 0 ? [] : asked;
}

/** Uses up a yes for once. `false`: something isn't allowed. */
export function spend(kept: Draft, session: SessionId, command: string, refs: readonly ItemRef[], now: EpochMs): boolean {
	const asked = refs.filter((ref) => !standing(kept, session, ref));
	if (asked.length === 0) return true;
	const at = onceFor(kept, session, command, asked, now);
	if (at < 0) return false;
	kept.once = kept.once.filter((_, index) => index !== at);
	return true;
}

export function allow(kept: Draft, how: HowLong, session: SessionId, command: string, rows: readonly ItemRow[], now: EpochMs): void {
	kept.once = kept.once.filter((each) => now - each.at < ONCE_MS);
	if (how === "once") kept.once = [...kept.once, { session, command, items: rows.map(({ vault, item }) => ({ vault, item })), at: now }];
	else if (how === "chat")
		kept.chats = [
			...kept.chats.filter((each) => each.session !== session || !rows.some((row) => same(row, each))),
			...rows.map(({ vault, item }) => ({ vault, item, session })),
		].slice(-CHATS_MAX);
	else for (const row of rows) setAlways(kept, row, now);
}

export function setAlways(kept: Draft, { vault, item, title, vaultName }: ItemRow, now: EpochMs): void {
	if (!kept.always.some((each) => same(each, { vault, item }))) kept.always = [...kept.always, { vault, item, title, vaultName, at: now }];
}

/** No agent uses it without asking any more, in the chats that had it either. */
export function unset(kept: Draft, ref: ItemRef): void {
	kept.always = kept.always.filter((each) => !same(each, ref));
	kept.chats = kept.chats.filter((each) => !same(each, ref));
}

/** What was allowed just now is taken back: the question had closed meanwhile. */
export function takeBack(kept: Draft, how: HowLong, session: SessionId, command: string, rows: readonly ItemRow[]): void {
	const here = (each: ItemRef) => rows.some((row) => same(row, each));
	if (how === "once") kept.once = kept.once.filter((each) => each.session !== session || each.command !== command);
	else if (how === "chat") kept.chats = kept.chats.filter((each) => each.session !== session || !here(each));
	else kept.always = kept.always.filter((each) => !here(each));
}
