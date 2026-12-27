// GitHub's answers to the pull requests page read into its contract. Every field is checked: a missing or odd one is
// read as absent. Pure: the server asks (`hub.ts`), the tests feed this recorded answers.

import type { EpochMs } from "@earendil-works/pi-roam/v1";
import type { ChecksMark } from "./checks.ts";
import {
	conclusionState,
	decisionOf,
	field,
	list,
	mergeableOf,
	reviewStateOf,
	stateOf,
	text,
	webUrl,
} from "./gh-parse.ts";
import type {
	Actor,
	Group,
	Happened,
	Label,
	Listed,
	MergeMethod,
	Pull,
	PullFile,
	PullReview,
	PullThread,
	Remark,
	Run,
} from "./pulls.ts";

const nodes = (value: unknown, key: string): readonly unknown[] =>
	list(field(field(value, key), "nodes")).filter((each) => each !== null);
const count = (value: unknown, key: string): number => {
	const found = field(value, key);
	return typeof found === "number" && Number.isSafeInteger(found) && found > 0 ? found : 0;
};
const timeOf = (value: unknown): EpochMs => {
	const at = Date.parse(text(value));
	return (Number.isNaN(at) ? 0 : at) as EpochMs;
};
const total = (value: unknown, key: string) => count(field(value, key), "totalCount");

/** `value` as someone; GitHub answers `null` for a deleted account. */
export function actorOf(value: unknown): Actor {
	const login = text(field(value, "login")) || text(field(value, "name"));
	return login === ""
		? { login: "ghost", avatar: null, bot: false }
		: {
				login: login.replace(/\[bot\]$/, ""),
				avatar: webUrl(field(value, "avatarUrl")),
				bot: field(value, "__typename") === "Bot" || login.endsWith("[bot]"),
			};
}

const labelsOf = (value: unknown): Label[] =>
	nodes(value, "labels").map((each) => ({ name: text(field(each, "name")), color: text(field(each, "color")) }));

/** A rollup's state as the one mark. */
function markOf(rollup: unknown): ChecksMark {
	const state = text(field(rollup, "state"));
	if (state === "SUCCESS") return "passing";
	if (state === "FAILURE" || state === "ERROR") return "failing";
	return state === "" ? "none" : "running";
}

/** The groups' answers as the list: a pull request in two groups is in the first. */
export function listedOf(answers: Readonly<Record<Group, unknown>>): {
	readonly rows: Listed[];
	readonly more: boolean;
} {
	const rows = new Map<string, Listed>();
	let more = false;
	for (const group of ["asked", "mine", "others"] satisfies Group[]) {
		const data = field(answers[group], "data");
		const found = field(data, "search");
		more ||= field(field(found, "pageInfo"), "hasNextPage") === true;
		for (const each of nodes(data, "search")) {
			const repo = text(field(field(each, "repository"), "nameWithOwner"));
			const number = count(each, "number");
			const key = `${repo}#${number}`;
			if (number === 0 || rows.has(key)) continue;
			rows.set(key, {
				repo,
				number,
				group,
				title: text(field(each, "title")),
				url: webUrl(field(each, "url")),
				state: stateOf(text(field(each, "state")), field(each, "isDraft") === true),
				private: field(field(each, "repository"), "isPrivate") === true,
				author: actorOf(field(each, "author")),
				additions: count(each, "additions"),
				deletions: count(each, "deletions"),
				updatedAt: timeOf(field(each, "updatedAt")),
				mergeable: mergeableOf(text(field(each, "mergeable"))),
				review: decisionOf(text(field(each, "reviewDecision"))),
				checks: markOf(field(field(nodes(each, "commits")[0], "commit"), "statusCheckRollup")),
				labels: labelsOf(each),
			});
		}
	}
	return { rows: [...rows.values()].sort((a, b) => b.updatedAt - a.updatedAt), more };
}

/** Bodies longer than this stay on GitHub: one of them would outweigh everything else read. */
const BODY_MAX = 400_000;

function remarkOf(each: unknown): Remark {
	const html = text(field(each, "bodyHTML"));
	return {
		id: text(field(each, "id")),
		number: count(each, "databaseId"),
		author: actorOf(field(each, "author")),
		at: timeOf(field(each, "createdAt")),
		html: html.length > BODY_MAX ? "<p><em>Too long to show here.</em></p>" : html,
		url: webUrl(field(each, "url")),
	};
}

/** The checks, one per name and workflow: the newest run stands, as on GitHub's own page. */
function runsOf(contexts: readonly unknown[]): Run[] {
	const newest = new Map<string, { readonly run: Run; readonly began: number }>();
	for (const each of contexts) {
		const status = field(each, "__typename") === "StatusContext";
		const began = timeOf(field(each, status ? "createdAt" : "startedAt"));
		const ended = timeOf(field(each, "completedAt"));
		const suite = field(each, "checkSuite");
		const app = field(suite, "app");
		const state = text(field(each, "state"));
		const run: Run = {
			name: text(field(each, status ? "context" : "name"), "check"),
			workflow: text(field(field(field(suite, "workflowRun"), "workflow"), "name")),
			app: status
				? { name: text(field(field(each, "creator"), "login")), avatar: webUrl(field(each, "avatarUrl")) }
				: app === null || app === undefined
					? null
					: { name: text(field(app, "name")), avatar: webUrl(field(app, "logoUrl")) },
			state: status
				? state === "SUCCESS"
					? "pass"
					: state === "FAILURE" || state === "ERROR"
						? "fail"
						: "running"
				: text(field(each, "status")) === "COMPLETED"
					? conclusionState(text(field(each, "conclusion")))
					: "running",
			required: field(each, "isRequired") === true,
			took: !status && began > 0 && ended >= began ? Math.round((ended - began) / 1000) : null,
			url: webUrl(field(each, status ? "targetUrl" : "detailsUrl")),
		};
		const key = `${run.workflow}\n${run.name}`;
		const held = newest.get(key);
		if (held === undefined || began >= held.began) newest.set(key, { run, began });
	}
	return [...newest.values()].map(({ run }) => run);
}

function threadOf(each: unknown): PullThread {
	const comments = nodes(each, "comments");
	const line = count(each, "line") || count(each, "originalLine");
	const resolved = field(each, "isResolved") === true;
	return {
		id: text(field(each, "id")),
		path: text(field(each, "path")),
		line: line === 0 ? null : line,
		side: field(each, "diffSide") === "LEFT" ? "old" : "new",
		outdated: field(each, "isOutdated") === true,
		resolved,
		canResolve: field(each, resolved ? "viewerCanUnresolve" : "viewerCanResolve") === true,
		canReply: field(each, "viewerCanReply") === true,
		hunk: text(field(comments[0], "diffHunk")).split("\n").slice(-4).join("\n"),
		remarks: comments.map(remarkOf),
		more: Math.max(0, total(each, "comments") - comments.length),
	};
}

const HAPPENED: Readonly<Record<string, readonly [Happened["kind"], (each: unknown) => string]>> = {
	MergedEvent: ["merged", (each) => text(field(each, "mergeRefName"))],
	ClosedEvent: ["closed", () => ""],
	ReopenedEvent: ["reopened", () => ""],
	ReadyForReviewEvent: ["ready", () => ""],
	ConvertToDraftEvent: ["draft", () => ""],
	HeadRefForcePushedEvent: ["forced", (each) => text(field(field(each, "afterCommit"), "abbreviatedOid"))],
	HeadRefDeletedEvent: ["deleted", (each) => text(field(each, "headRefName"))],
	ReviewRequestedEvent: ["asked", (each) => actorOf(field(each, "requestedReviewer")).login],
	LabeledEvent: ["labeled", (each) => text(field(field(each, "label"), "name"))],
	RenamedTitleEvent: ["renamed", (each) => text(field(each, "currentTitle"))],
	AutoMergeEnabledEvent: ["auto", () => ""],
};

function happenedOf(each: unknown): Happened[] {
	const said = HAPPENED[text(field(each, "__typename"))];
	if (said === undefined) return [];
	const [kind, what] = said;
	return [
		{
			id: text(field(each, "id")),
			kind,
			actor: actorOf(field(each, "actor")),
			at: timeOf(field(each, "createdAt")),
			what: what(each),
		},
	];
}

const STANDINGS: Readonly<Record<string, Pull["merge"]["standing"]>> = {
	CLEAN: "clean",
	HAS_HOOKS: "clean",
	UNSTABLE: "unstable",
	BEHIND: "behind",
	BLOCKED: "blocked",
	DIRTY: "dirty",
	DRAFT: "draft",
};

const WRITES: ReadonlySet<string> = new Set(["ADMIN", "MAINTAIN", "WRITE"]);

/** The pull request query's answer; `undefined` where there is no such pull request. */
export function pullOf(repo: string, number: number, answer: unknown): Pull | undefined {
	const data = field(answer, "data");
	const repository = field(data, "repository");
	const pr = field(repository, "pullRequest");
	const id = text(field(pr, "id"));
	if (id === "") return undefined;
	const sha = text(field(pr, "headRefOid"));
	const remarks = nodes(pr, "comments");
	const reviews = nodes(pr, "reviews");
	const threads = nodes(pr, "reviewThreads");
	const commits = nodes(pr, "commits");
	const contexts = field(field(field(nodes(pr, "head")[0], "commit"), "statusCheckRollup"), "contexts");
	const methods = (
		[
			["squash", "squashMergeAllowed"],
			["merge", "mergeCommitAllowed"],
			["rebase", "rebaseMergeAllowed"],
		] as const
	)
		.filter(([, key]) => field(repository, key) === true)
		.map(([method]) => method);
	const preferred = text(field(repository, "viewerDefaultMergeMethod")).toLowerCase() as MergeMethod;
	return {
		repo,
		number,
		id,
		title: text(field(pr, "title")),
		url: webUrl(field(pr, "url")),
		state: stateOf(text(field(pr, "state")), field(pr, "isDraft") === true),
		private: field(repository, "isPrivate") === true,
		author: actorOf(field(pr, "author")),
		viewer: actorOf(field(data, "viewer")),
		head: text(field(pr, "headRefName")),
		base: text(field(pr, "baseRefName")),
		sha,
		additions: count(pr, "additions"),
		deletions: count(pr, "deletions"),
		files: count(pr, "changedFiles"),
		createdAt: timeOf(field(pr, "createdAt")),
		updatedAt: timeOf(field(pr, "updatedAt")),
		html: text(field(pr, "bodyHTML")),
		mergeable: mergeableOf(text(field(pr, "mergeable"))),
		review: decisionOf(text(field(pr, "reviewDecision"))),
		labels: labelsOf(pr),
		waiting: nodes(pr, "reviewRequests").map((each) => actorOf(field(each, "requestedReviewer"))),
		runs: runsOf(list(field(contexts, "nodes"))),
		runsMore: field(field(contexts, "pageInfo"), "hasNextPage") === true,
		remarks: remarks.filter((each) => field(each, "isMinimized") !== true).map(remarkOf),
		remarksMore: total(pr, "comments") > remarks.length,
		reviews: reviews.flatMap((each): PullReview[] => {
			const state = reviewStateOf(text(field(each, "state")));
			return state === undefined
				? []
				: [{ ...remarkOf(each), state, stale: text(field(field(each, "commit"), "oid")) !== sha }];
		}),
		reviewsMore: total(pr, "reviews") > reviews.length,
		threads: threads.map(threadOf),
		threadsMore: total(pr, "reviewThreads") > threads.length,
		commits: commits.map((each) => {
			const commit = field(each, "commit");
			const author = field(commit, "author");
			const user = field(author, "user");
			return {
				sha: text(field(commit, "oid")),
				title: text(field(commit, "messageHeadline")),
				author: actorOf(user ?? author),
				at: timeOf(field(commit, "committedDate")),
				checks: markOf(field(commit, "statusCheckRollup")),
				url: webUrl(field(each, "url")),
			};
		}),
		commitsMore: total(pr, "commits") > commits.length,
		happened: nodes(pr, "timelineItems").flatMap(happenedOf),
		merge: {
			standing: STANDINGS[text(field(pr, "mergeStateStatus"))] ?? "unknown",
			methods,
			preferred: methods.includes(preferred) ? preferred : (methods[0] ?? "merge"),
			auto: field(pr, "autoMergeRequest") !== null && field(pr, "autoMergeRequest") !== undefined,
			canAuto: field(repository, "autoMergeAllowed") === true && field(pr, "viewerCanEnableAutoMerge") === true,
		},
		can: {
			write: WRITES.has(text(field(repository, "viewerPermission"))),
			update: field(pr, "viewerCanUpdate") === true,
			updateBranch: field(pr, "viewerCanUpdateBranch") === true,
		},
	};
}

/** GitHub's REST answer as changed files. */
export function filesOf(answer: unknown): PullFile[] {
	return list(answer).map((each) => {
		const status = text(field(each, "status"));
		const previous = text(field(each, "previous_filename"));
		return {
			path: text(field(each, "filename")),
			...(previous === "" ? {} : { previous }),
			change: status === "added" || status === "removed" || status === "renamed" ? status : "modified",
			additions: count(each, "additions"),
			deletions: count(each, "deletions"),
			patch: text(field(each, "patch")),
		};
	});
}
