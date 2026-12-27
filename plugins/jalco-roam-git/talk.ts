// What was said and done on a pull request, put in order for its Summary and Timeline. Pure.

import type { Review } from "./contract.ts";
import type { Actor, Commit, Happened, Pull, PullReview, PullThread, Remark, Run } from "./pulls.ts";

/** Something said: on its own, on the code, or with a review. */
export type Said =
	| { readonly kind: "remark"; readonly id: string; readonly at: number; readonly remark: Remark }
	| { readonly kind: "review"; readonly id: string; readonly at: number; readonly review: PullReview }
	| { readonly kind: "thread"; readonly id: string; readonly at: number; readonly thread: PullThread };

/** Everything said, oldest first. A review with neither words nor a verdict only carries its threads, so it is left out. */
export function said(pull: Pull): Said[] {
	return [
		...pull.remarks.map((remark): Said => ({ kind: "remark", id: remark.id, at: remark.at, remark })),
		...pull.reviews
			.filter((review) => review.html.trim() !== "" || review.state !== "commented")
			.map((review): Said => ({ kind: "review", id: review.id, at: review.at, review })),
		...pull.threads.flatMap((thread): Said[] =>
			thread.remarks[0] === undefined ? [] : [{ kind: "thread", id: thread.id, at: thread.remarks[0].at, thread }],
		),
	].sort((a, b) => a.at - b.at);
}

export const authorOf = (each: Said): Actor =>
	each.kind === "remark"
		? each.remark.author
		: each.kind === "review"
			? each.review.author
			: each.thread.remarks[0]!.author;

/** Settled: a resolved thread or a dismissed review. */
export const settled = (each: Said): boolean =>
	each.kind === "thread" ? each.thread.resolved : each.kind === "review" && each.review.state === "dismissed";

export type Reviewer = {
	readonly actor: Actor;
	/** What they last said; `waiting` before that, or when asked again. */
	readonly verdict: Review["state"] | "waiting";
	/** Said of an earlier commit. */
	readonly stale: boolean;
};

/** Who reviews it, apps too: each one's last verdict, which a later comment does not take back. */
export function reviewersOf(pull: Pull): Reviewer[] {
	const found = new Map<string, Reviewer>();
	for (const review of [...pull.reviews].sort((a, b) => a.at - b.at)) {
		if (review.author.login === pull.author.login) continue;
		const held = found.get(review.author.login);
		if (review.state === "commented" && held !== undefined && held.verdict !== "commented") continue;
		found.set(review.author.login, { actor: review.author, verdict: review.state, stale: review.stale });
	}
	for (const actor of pull.waiting) found.set(actor.login, { actor, verdict: "waiting", stale: false });
	return [...found.values()];
}

export type Event =
	| { readonly kind: "opened"; readonly id: string; readonly at: number }
	| { readonly kind: "commit"; readonly id: string; readonly at: number; readonly commit: Commit }
	| { readonly kind: "happened"; readonly id: string; readonly at: number; readonly happened: Happened }
	| { readonly kind: "said"; readonly id: string; readonly at: number; readonly said: Said };

/** The whole story, oldest first. Commits written before it was opened come first. */
export function timeline(pull: Pull): Event[] {
	return [
		{ kind: "opened" as const, id: "opened", at: pull.createdAt },
		...pull.commits.map((commit): Event => ({ kind: "commit", id: commit.sha, at: commit.at, commit })),
		...pull.happened.map((happened): Event => ({ kind: "happened", id: happened.id, at: happened.at, happened })),
		...said(pull).map((each): Event => ({ kind: "said", id: each.id, at: each.at, said: each })),
	].sort((a, b) => a.at - b.at);
}

const RANK = { fail: 0, running: 1, pass: 2, skipped: 3 } as const;

/** The checks with what needs a look first. */
export const ranked = (runs: readonly Run[]): Run[] =>
	[...runs].sort((a, b) => RANK[a.state] - RANK[b.state] || a.name.localeCompare(b.name));

/** The checks in a few words. */
export function summed(runs: readonly Run[]): { readonly state: Run["state"]; readonly words: string } | undefined {
	const count = (state: Run["state"]) => runs.filter((run) => run.state === state).length;
	if (runs.length === 0) return undefined;
	if (count("fail") > 0) return { state: "fail", words: `${count("fail")} of ${runs.length} failed` };
	if (count("running") > 0) return { state: "running", words: `${count("running")} of ${runs.length} running` };
	return count("pass") > 0
		? { state: "pass", words: `${count("pass")} passed` }
		: { state: "skipped", words: "All skipped" };
}

/** Why GitHub would not merge it now, or nothing. */
export function blocked(pull: Pull): string | undefined {
	if (pull.state === "draft") return "Still a draft";
	if (pull.state !== "open") return undefined;
	if (!pull.can.write) return "You have no write access";
	if (pull.mergeable === "conflicting" || pull.merge.standing === "dirty") return `Conflicts with ${pull.base}`;
	if (pull.merge.standing === "behind") return `Behind ${pull.base}`;
	if (pull.merge.standing === "blocked") {
		if (pull.review === "changesRequested") return "Changes requested";
		if (pull.review === "reviewRequired") return "Waiting for an approval";
		if (pull.runs.some((run) => run.required && run.state === "fail")) return "A required check failed";
		if (pull.runs.some((run) => run.required && run.state === "running")) return "Required checks are running";
		if (pull.threads.some((thread) => !thread.resolved)) return "Unresolved threads";
		return "The branch's rules are not met";
	}
	if (pull.merge.standing === "unknown") return "GitHub is still checking it";
	return undefined;
}

/** One of each, in the order they first came. */
export const distinct = (actors: readonly Actor[]): Actor[] => [
	...new Map(actors.map((actor) => [actor.login, actor] as const)).values(),
];

/** Everyone who said something, in the order they came. */
export const speakers = (all: readonly Said[]): Actor[] =>
	distinct(
		all.flatMap((each) =>
			each.kind === "thread" ? each.thread.remarks.map((remark) => remark.author) : [authorOf(each)],
		),
	);
