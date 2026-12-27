// What the pull requests page and pane hold on the page: the way to GitHub, the last answers (so going back shows them
// at once), and what the person wrote and has not sent.

import { arr, bool, type Context, epochNow, PI_WORKSPACE, str } from "@earendil-works/pi-roam/v1";
import {
	type PageSlot,
	plugin,
	type SlotValue,
	useAction,
	useHeld,
	usePageSlot,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import {
	type Act,
	LineNote,
	type Listed,
	type Pull,
	type PullFile,
	type PullRef,
	type PullsId,
	PullsKind,
	type Scope,
} from "./pulls.ts";

const web = plugin("jalco.roam-git");

type Held<T> = { readonly value: T; readonly at: number } | null;
export const ListSlot = web.pageSlot<Held<{ readonly rows: readonly Listed[]; readonly more: boolean }>>("list", {
	initial: null,
});
export const PullSlot = web.pageSlot<Held<Pull>>("pull", { initial: null });
/** The files of one commit, as far as they were read. */
export const FilesSlot = web.pageSlot<
	Held<{ readonly files: readonly PullFile[]; readonly more: boolean; readonly page: number }>
>("files", { initial: null });

const words = (short: string) =>
	web.pageSlot<string>(short, { initial: "", stored: { version: 1, schema: str(), evict: "last" } });
/** Words not sent yet, by where they go (`o/n#1:comment`, `:review`, `:line`, `:<thread>`). */
export const WordsSlot = words("words");
/** The comments on lines which wait for their review, by pull request. */
export const NotesSlot = web.pageSlot<readonly LineNote[]>("notes", {
	initial: [],
	stored: { version: 1, schema: arr(LineNote), evict: "last" },
});
export const SplitSlot = web.pageSlot<boolean>("split", { initial: false, stored: { version: 1, schema: bool() } });
export const BotsSlot = web.pageSlot<boolean>("bots", { initial: true, stored: { version: 1, schema: bool() } });
export const ResolvedSlot = web.pageSlot<boolean>("resolved", {
	initial: false,
	stored: { version: 1, schema: bool() },
});
export const NewestSlot = web.pageSlot<boolean>("newest", { initial: false, stored: { version: 1, schema: bool() } });
/** The files the person ticked as viewed, each as `<commit>:<path>`. */
export const ViewedSlot = web.pageSlot<readonly string[]>("viewed", {
	initial: [],
	stored: { version: 1, schema: arr(str()) },
});

export const keyOf = ({ repo, number }: PullRef) => `${repo}#${number}`;

export type Hub = {
	list(args: { scope: Scope }, ctx: Context): Promise<{ readonly rows: readonly Listed[]; readonly more: boolean }>;
	pull(ref: PullRef, ctx: Context): Promise<Pull>;
	files(
		args: { ref: PullRef; page: number },
		ctx: Context,
	): Promise<{ readonly files: readonly PullFile[]; readonly more: boolean }>;
	act(args: { ref: PullRef; id: string; act: Act }, ctx: Context): Promise<null>;
};

/** This Pi's pull requests thing: `undefined` while it is read, `null` for whoever may not use it. */
export function useHub(): Hub | null | undefined {
	const things = useThings(PI_WORKSPACE, { kind: PullsKind });
	const thing = things.kind === "ready" ? (things.rows[0]?.thing as PullsId | undefined) : undefined;
	const hold = useHeld(PullsKind.contract, { workspace: PI_WORKSPACE, thing: thing ?? ("" as PullsId) }, []);
	if (things.kind === "loading") return undefined;
	if (thing === undefined) return null;
	if (hold.kind === "loading") return undefined;
	return hold.kind === "ready" ? ((hold.held.can.read as Hub | undefined) ?? null) : null;
}

export type Fresh<T> = {
	readonly value: T | undefined;
	/** Why the last read failed; `value` is then the one before it. */
	readonly error: string | undefined;
	readonly reading: boolean;
	readonly refresh: () => void;
};

/** `slot`'s value at `part`, read as it shows, every `every` ms while the page is in view, and on `refresh`. */
export function useFresh<T extends SlotValue>(
	slot: PageSlot<Held<T>>,
	part: string,
	hub: Hub | null | undefined,
	read: (hub: Hub, ctx: Context) => Promise<T>,
	every: number,
): Fresh<T> {
	const [held, setHeld] = usePageSlot(slot, part);
	const action = useAction();
	const [error, setError] = useState<{ readonly part: string; readonly text: string }>();
	const [reading, setReading] = useState(0);
	const ask = useEffectEvent(async () => {
		if (hub === null || hub === undefined) return;
		setReading((count) => count + 1);
		const result = await action.overlap((ctx) => read(hub, ctx));
		setReading((count) => count - 1);
		if (result.kind === "done") {
			setHeld({ value: result.value, at: epochNow() });
			setError(undefined);
		} else setError({ part, text: result.error });
	});
	const stale = useEffectEvent((age: number) => held === null || epochNow() - held.at >= age);
	const ready = hub !== null && hub !== undefined;
	useEffect(() => {
		if (!ready) return;
		if (stale(5_000)) void ask();
		const again = () => {
			if (document.visibilityState === "visible" && stale(every - 1_000)) void ask();
		};
		const timer = setInterval(again, every);
		document.addEventListener("visibilitychange", again);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", again);
		};
	}, [ready, part, every]);
	const refresh = useCallback(() => void ask(), []);
	return { value: held?.value, error: error?.part === part ? error.text : undefined, reading: reading > 0, refresh };
}

/** Does one thing on GitHub for `pull`: answers whether it went through. */
export type Doing = {
	readonly pending: Act["kind"] | undefined;
	readonly error: string | undefined;
	readonly run: (act: Act) => Promise<boolean>;
};

export function useDoing(hub: Hub, pull: Pull, done: () => void): Doing {
	const action = useAction();
	const [pending, setPending] = useState<Act["kind"]>();
	const run = async (act: Act) => {
		setPending(act.kind);
		const result = await action.run((ctx) =>
			hub.act({ ref: { repo: pull.repo, number: pull.number }, id: pull.id, act }, ctx),
		);
		if (result.kind === "busy") return false;
		setPending(undefined);
		// After a refusal too: it often means there is something new.
		done();
		return result.kind === "done";
	};
	return { pending: action.pending ? pending : undefined, error: action.error, run };
}
