// GitHub's answers for the pull requests page, made up in its shapes: three pull requests in the list, and one whole.

const at = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const who = (login: string, bot = false) => ({ login, avatarUrl: "", __typename: bot ? "Bot" : "User" });
const nodes = (all: readonly unknown[]) => ({ totalCount: all.length, pageInfo: { hasNextPage: false }, nodes: all });
const rollup = (state: string) => nodes([{ commit: { statusCheckRollup: { state } } }]);

const row = (number: number, title: string, over: object = {}) => ({
	number,
	title,
	url: `https://github.com/acme/shop/pull/${number}`,
	state: "OPEN",
	isDraft: false,
	additions: 120,
	deletions: 14,
	updatedAt: at(number),
	mergeable: "MERGEABLE",
	reviewDecision: "REVIEW_REQUIRED",
	author: who("ann"),
	repository: { nameWithOwner: "acme/shop", isPrivate: true },
	labels: nodes([{ name: "checkout", color: "0e8a16" }]),
	commits: rollup("SUCCESS"),
	...over,
});

export const LISTS = {
	asked: { data: { search: nodes([row(12, "Take a second address at checkout", { author: who("ben") })]) } },
	mine: {
		data: {
			search: nodes([
				row(34, "Add the checkout API", { commits: rollup("FAILURE") }),
				row(35, "W".repeat(300), { isDraft: true }),
			]),
		},
	},
	others: {
		data: {
			search: nodes([
				row(12, "Take a second address at checkout"),
				row(40, "Bump the parser", { author: who("dependabot", true) }),
			]),
		},
	},
};

const remark = (id: number, login: string, body: string, minutes: number, bot = false) => ({
	id: `C${id}`,
	databaseId: id,
	author: who(login, bot),
	createdAt: at(minutes),
	bodyHTML: body,
	url: `https://github.com/acme/shop/pull/34#c${id}`,
});
const run = (name: string, status: string, conclusion: string | null, app: string, over: object = {}) => ({
	__typename: "CheckRun",
	name,
	status,
	conclusion,
	startedAt: at(20),
	completedAt: conclusion === null ? null : at(18),
	detailsUrl: "https://github.com/acme/shop/actions",
	isRequired: true,
	checkSuite: { app: { name: app, logoUrl: "" }, workflowRun: { workflow: { name: "CI" } } },
	...over,
});

export const SHA = "a".repeat(40);
export const PATCH = `@@ -1,4 +1,5 @@ export function total
 export function total(items) {
-  return items.reduce((sum, item) => sum + item.price, 0);
+  const sum = items.reduce((all, item) => all + item.price * item.count, 0);
+  return Math.round(sum * 100) / 100;
 }
 
@@ -20,2 +21,3 @@
 const TAX = 0.2;
+export const FREE_FROM = 50;
 export { TAX };`;

export const PULL = {
	data: {
		viewer: { login: "cat", avatarUrl: "" },
		repository: {
			isPrivate: true,
			viewerPermission: "WRITE",
			viewerDefaultMergeMethod: "SQUASH",
			autoMergeAllowed: true,
			squashMergeAllowed: true,
			mergeCommitAllowed: false,
			rebaseMergeAllowed: true,
			pullRequest: {
				id: "PR_1",
				title: "Add the checkout API",
				url: "https://github.com/acme/shop/pull/34",
				state: "OPEN",
				isDraft: false,
				author: who("ann"),
				headRefName: "ann/checkout-api",
				baseRefName: "main",
				headRefOid: SHA,
				additions: 120,
				deletions: 14,
				changedFiles: 2,
				createdAt: at(300),
				updatedAt: at(5),
				mergeable: "MERGEABLE",
				mergeStateStatus: "CLEAN",
				reviewDecision: "APPROVED",
				bodyHTML: `<p>Adds the API.</p><script>window.pwned = 1</script><img src="https://evil.example/x.png" alt="a picture"><p><a href="javascript:window.pwned=1">odd</a> <a href="/acme/shop">home</a></p><div onclick="window.pwned=1" style="position:fixed;inset:0">Shown plainly</div><pre><code>curl /checkout</code></pre>`,
				viewerCanUpdate: true,
				viewerCanUpdateBranch: false,
				viewerCanEnableAutoMerge: false,
				autoMergeRequest: null,
				labels: nodes([{ name: "checkout", color: "0e8a16" }]),
				reviewRequests: nodes([{ requestedReviewer: who("dee") }]),
				comments: nodes([
					remark(1, "deploys", "<p>Preview is ready.</p>", 200, true),
					remark(2, "ann", "<p>Thanks, will look.</p>", 100),
				]),
				reviews: nodes([
					{ ...remark(3, "ben", "<p>Looks right to me.</p>", 90), state: "APPROVED", commit: { oid: SHA } },
					{
						...remark(4, "reviewbot", "", 150, true),
						state: "CHANGES_REQUESTED",
						commit: { oid: "b".repeat(40) },
					},
					{ ...remark(9, "ben", "", 80), state: "COMMENTED", commit: { oid: SHA } },
				]),
				reviewThreads: nodes([
					{
						id: "T1",
						path: "src/total.js",
						line: 3,
						originalLine: 3,
						diffSide: "RIGHT",
						isOutdated: false,
						isResolved: false,
						viewerCanResolve: true,
						viewerCanUnresolve: false,
						viewerCanReply: true,
						comments: nodes([
							{
								...remark(5, "reviewbot", "<p>This rounds twice.</p>", 150, true),
								diffHunk: "@@ -1 +1 @@\n+  return Math.round(sum * 100) / 100;",
							},
							remark(6, "ann", "<p>It does not.</p>", 120),
						]),
					},
					{
						id: "T2",
						path: "src/total.js",
						line: null,
						originalLine: 9,
						diffSide: "RIGHT",
						isOutdated: true,
						isResolved: true,
						viewerCanResolve: false,
						viewerCanUnresolve: true,
						viewerCanReply: true,
						comments: nodes([
							{ ...remark(7, "ben", "<p>Name this.</p>", 140), diffHunk: "@@ -1 +1 @@\n const TAX = 0.2;" },
						]),
					},
				]),
				commits: nodes([
					{
						url: "https://github.com/acme/shop/commit/a",
						commit: {
							oid: SHA,
							messageHeadline: "feat: add the checkout API",
							committedDate: at(280),
							author: { name: "Ann", avatarUrl: "", user: who("ann") },
							statusCheckRollup: { state: "FAILURE" },
						},
					},
				]),
				head: nodes([
					{
						commit: {
							statusCheckRollup: {
								contexts: nodes([
									run("test", "COMPLETED", "FAILURE", "GitHub Actions"),
									run("lint", "COMPLETED", "SUCCESS", "GitHub Actions"),
									run("build", "IN_PROGRESS", null, "GitHub Actions"),
									{
										__typename: "StatusContext",
										context: "preview",
										state: "SUCCESS",
										targetUrl: null,
										avatarUrl: "",
										createdAt: at(30),
										isRequired: false,
										creator: { login: "deploys" },
									},
								]),
							},
						},
					},
				]),
				timelineItems: nodes([
					{
						__typename: "ReviewRequestedEvent",
						id: "E1",
						actor: who("ann"),
						createdAt: at(290),
						requestedReviewer: who("dee"),
					},
				]),
			},
		},
	},
};

export const FILES = [
	{ filename: "src/total.js", status: "modified", additions: 3, deletions: 1, patch: PATCH },
	{ filename: "public/logo.png", status: "added", additions: 0, deletions: 0 },
];
