// The pull requests page's contract. Data only: every facet imports it.
//
// `PullsKind`: one per Pi, holding nothing. Its methods ask GitHub anew with this device's own `gh`, and act there as
// whoever that is signed in as. So only an admin of the Pi may read or act, and no agent.

import {
	admin,
	arr,
	bool,
	EpochMs,
	type IdOf,
	int,
	lit,
	method,
	nul,
	obj,
	oneOf,
	opt,
	type Static,
	str,
	union,
} from "@earendil-works/pi-roam/v1";
import { CheckState, ChecksMark, Mergeable, PrState, ReviewDecision, ReviewState } from "./contract.ts";
import { messages } from "./messages.ts";
import { roamGitPlugin } from "./plugin.ts";

/** The page's view: the coding app hosts it in its main area. */
export const PullsView = roamGitPlugin.view("pulls");

const Url = union([str({ max: 4096 }), nul()]);
const At = EpochMs;

/** A pull request by its name on github.com. */
export const PullRef = obj({
	repo: str({ max: 200, pattern: "^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$" }),
	number: int({ min: 1 }),
});
export type PullRef = Static<typeof PullRef>;

/** Someone on GitHub; `bot` for an app. A deleted account is `ghost`. */
export const Actor = obj({ login: str({ max: 200 }), avatar: Url, bot: bool() });
export type Actor = Static<typeof Actor>;

export const Label = obj({ name: str({ max: 200 }), color: str({ max: 10 }) });
export type Label = Static<typeof Label>;

/** Why a pull request is in the list. */
export const Group = oneOf("asked", "mine", "others");
export type Group = Static<typeof Group>;

/** A pull request as a row of the list. */
export const Listed = obj({
	repo: str({ max: 200 }),
	number: int({ min: 1 }),
	group: Group,
	title: str({ max: 1000 }),
	url: Url,
	state: PrState,
	private: bool(),
	author: Actor,
	additions: int({ min: 0 }),
	deletions: int({ min: 0 }),
	updatedAt: At,
	mergeable: Mergeable,
	review: ReviewDecision,
	checks: ChecksMark,
	labels: arr(Label),
});
export type Listed = Static<typeof Listed>;

export const Scope = oneOf("open", "merged", "closed");
export type Scope = Static<typeof Scope>;

/** A check on the newest commit, its newest run: `app` is what ran it. */
export const Run = obj({
	name: str({ max: 500 }),
	workflow: str({ max: 500 }),
	app: union([obj({ name: str({ max: 200 }), avatar: Url }), nul()]),
	state: CheckState,
	required: bool(),
	/** In seconds, once it is done. */
	took: union([int({ min: 0 }), nul()]),
	url: Url,
});
export type Run = Static<typeof Run>;

/** What someone wrote, as GitHub renders it; the page cleans it again before it shows (`html.ts`). */
const Body = str();

const REMARK = {
	id: str({ max: 200 }),
	/** Its number, which a reply names. */
	number: int({ min: 0 }),
	author: Actor,
	at: At,
	html: Body,
	url: Url,
};
export const Remark = obj(REMARK);
export type Remark = Static<typeof Remark>;

/** A review thread on the code: its remarks, the first opening it. */
export const PullThread = obj({
	id: str({ max: 200 }),
	path: str({ max: 2000 }),
	line: union([int(), nul()]),
	side: oneOf("old", "new"),
	outdated: bool(),
	resolved: bool(),
	canResolve: bool(),
	canReply: bool(),
	/** The lines it is about, as the diff had them. */
	hunk: str(),
	remarks: arr(Remark),
	/** Remarks GitHub holds beyond those. */
	more: int({ min: 0 }),
});
export type PullThread = Static<typeof PullThread>;

export const PullReview = obj({ ...REMARK, state: ReviewState, stale: bool() });
export type PullReview = Static<typeof PullReview>;

export const Commit = obj({
	sha: str({ max: 64 }),
	title: str({ max: 1000 }),
	author: Actor,
	at: At,
	checks: ChecksMark,
	url: Url,
});
export type Commit = Static<typeof Commit>;

/** What else happened: who did what, in `gh`'s words made short. */
export const Happened = obj({
	id: str({ max: 200 }),
	kind: oneOf(
		"merged",
		"closed",
		"reopened",
		"ready",
		"draft",
		"forced",
		"asked",
		"labeled",
		"renamed",
		"auto",
		"deleted",
	),
	actor: Actor,
	at: At,
	what: str({ max: 1000 }),
});
export type Happened = Static<typeof Happened>;

export const MergeMethod = oneOf("squash", "merge", "rebase");
export type MergeMethod = Static<typeof MergeMethod>;

/** Where the merge stands, in GitHub's terms. */
export const MergeStanding = oneOf("clean", "unstable", "behind", "blocked", "dirty", "draft", "unknown");

/** One pull request, whole. */
export const Pull = obj({
	repo: str({ max: 200 }),
	number: int({ min: 1 }),
	id: str({ max: 200 }),
	title: str({ max: 1000 }),
	url: Url,
	state: PrState,
	private: bool(),
	author: Actor,
	viewer: Actor,
	head: str({ max: 500 }),
	base: str({ max: 500 }),
	sha: str({ max: 64 }),
	additions: int({ min: 0 }),
	deletions: int({ min: 0 }),
	files: int({ min: 0 }),
	createdAt: At,
	updatedAt: At,
	html: Body,
	mergeable: Mergeable,
	review: ReviewDecision,
	labels: arr(Label),
	/** Asked for a review and not done yet. */
	waiting: arr(Actor),
	runs: arr(Run),
	runsMore: bool(),
	remarks: arr(Remark),
	remarksMore: bool(),
	reviews: arr(PullReview),
	reviewsMore: bool(),
	threads: arr(PullThread),
	threadsMore: bool(),
	commits: arr(Commit),
	commitsMore: bool(),
	happened: arr(Happened),
	merge: obj({
		standing: MergeStanding,
		methods: arr(MergeMethod),
		preferred: MergeMethod,
		/** GitHub merges it by itself once it may. */
		auto: bool(),
		canAuto: bool(),
	}),
	can: obj({ write: bool(), update: bool(), updateBranch: bool() }),
});
export type Pull = Static<typeof Pull>;

export const FileChange = oneOf("added", "modified", "removed", "renamed");

/** A changed file; `patch` is empty where GitHub sends none (a binary or a very large file). */
export const PullFile = obj({
	path: str({ max: 4096 }),
	previous: opt(str({ max: 4096 })),
	change: FileChange,
	additions: int({ min: 0 }),
	deletions: int({ min: 0 }),
	patch: str(),
});
export type PullFile = Static<typeof PullFile>;

const Text = str({ min: 1, max: 65_000 });
const Id = str({ min: 1, max: 200 });
const Sha = str({ min: 7, max: 64 });

/** A comment on lines, sent with a review. */
export const LineNote = obj({
	path: str({ min: 1, max: 4096 }),
	side: oneOf("old", "new"),
	line: int({ min: 1 }),
	from: opt(int({ min: 1 })),
	body: Text,
});
export type LineNote = Static<typeof LineNote>;

/** One thing done on GitHub as the person `gh` is signed in as. What names `sha` is refused once there are new commits. */
export const Act = union([
	obj({ kind: lit("comment"), body: Text }),
	obj({
		kind: lit("review"),
		verdict: oneOf("comment", "approve", "changes"),
		body: str({ max: 65_000 }),
		sha: Sha,
		notes: arr(LineNote, { max: 100 }),
	}),
	obj({ kind: lit("reply"), to: int({ min: 1 }), body: Text }),
	obj({ kind: lit("resolve"), thread: Id, resolved: bool() }),
	obj({ kind: lit("merge"), method: MergeMethod, sha: Sha }),
	obj({ kind: lit("auto"), method: MergeMethod, sha: Sha, on: bool() }),
	obj({ kind: lit("updateBranch"), sha: Sha }),
	obj({ kind: lit("ready"), ready: bool() }),
	obj({ kind: lit("open"), open: bool() }),
]);
export type Act = Static<typeof Act>;

export const PullsKind = roamGitPlugin.thing("pulls", {
	version: 1,
	state: {},
	methods: {
		/** The person's pull requests, the last touched first. */
		list: method(obj({ scope: Scope }), obj({ rows: arr(Listed), more: bool() })),
		pull: method(PullRef, Pull),
		/** Page `page` (from 1) of its changed files. */
		files: method(obj({ ref: PullRef, page: int({ min: 1, max: 30 }) }), obj({ files: arr(PullFile), more: bool() })),
		/** `id` is the pull request's own on GitHub (`Pull.id`). */
		act: method(obj({ ref: PullRef, id: Id, act: Act }), nul()),
	},
	ticks: {
		read: {
			label: messages.message("tickPulls"),
			for: "people",
			gives: ["list", "pull", "files", "act"],
			atLeast: admin,
		},
	},
	seed: { name: "Pull requests", input: {} },
});
export type PullsId = IdOf<typeof PullsKind>;
