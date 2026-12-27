// The pull requests page's way to GitHub: this device's `gh`, whose own sign-in it uses, so Pi keeps no token. What is
// sent goes in on stdin, never on a command line other programs can read.

import { spawn } from "node:child_process";
import { type Context, invalid } from "@earendil-works/pi-roam/v1";
import { failureOf, field, firstLine, list, text } from "./gh-parse.ts";
import { GH_ENV } from "./gh-run.ts";
import { messages } from "./messages.ts";
import type { Act, LineNote, Listed, Pull, PullFile, PullRef, Scope } from "./pulls.ts";
import { filesOf, listedOf, pullOf } from "./pulls-parse.ts";
import { LIST_QUERY, MUTATIONS, PULL_QUERY } from "./pulls-query.ts";

const TIMEOUT_MS = 30_000;
/** GitHub's own bound on a page of files is below this. */
const ANSWER_MAX = 32 * 1024 * 1024;

const refused = (said: string) => invalid("args", `github: ${said}`, { message: messages.message("githubSaid", said) });

/** Runs `gh api` with `input` as its body and answers its JSON. */
async function api(args: readonly string[], input: unknown, ctx: Context): Promise<unknown> {
	const { code, out, err } = await new Promise<{ code: number | null; out: string; err: string }>(
		(resolve, reject) => {
			const gh = spawn("gh", ["api", ...args, ...(input === undefined ? [] : ["--input", "-"])], {
				env: { ...process.env, ...GH_ENV },
				timeout: TIMEOUT_MS,
				...(ctx.abortSignal === undefined ? {} : { signal: ctx.abortSignal }),
			});
			const out: Buffer[] = [];
			let size = 0;
			let err = "";
			gh.stdout.on("data", (chunk: Buffer) => {
				size += chunk.length;
				if (size > ANSWER_MAX) gh.kill();
				else out.push(chunk);
			});
			gh.stderr.on("data", (chunk: Buffer) => {
				if (err.length < 8192) err += String(chunk);
			});
			gh.on("error", reject);
			gh.on("close", (code) => resolve({ code, out: Buffer.concat(out).toString("utf8"), err }));
			gh.stdin.on("error", () => {});
			gh.stdin.end(input === undefined ? "" : JSON.stringify(input));
		},
	).catch((error: NodeJS.ErrnoException) => {
		ctx.abortSignal?.throwIfAborted();
		throw error.code === "ENOENT"
			? invalid("args", "github: no gh", { message: messages.message("ghMissing") })
			: error;
	});
	if (code === null) throw invalid("args", "github: gh took too long", { message: messages.message("timedOut") });
	let answer: unknown;
	try {
		answer = out === "" ? undefined : JSON.parse(out);
	} catch {
		answer = undefined;
	}
	if (code !== 0) {
		if (failureOf(code, err).kind === "notSignedIn")
			throw invalid("args", "github: gh is not signed in", { message: messages.message("notSignedIn") });
		// GitHub's own reason is in its answer; gh adds only the status to it.
		const said = list(field(answer, "errors"))
			.map((each) => text(field(each, "message")) || text(each))
			.filter((each) => each !== "");
		throw refused(said.join(" ") || text(field(answer, "message")) || firstLine(err) || `gh exited with ${code}`);
	}
	return answer;
}

const graphql = (query: string, variables: Record<string, unknown>, ctx: Context) =>
	api(["graphql"], { query, variables }, ctx);

const SCOPES: Readonly<Record<Scope, string>> = {
	open: "is:open",
	merged: "is:merged",
	closed: "is:closed is:unmerged",
};

export async function readList(
	scope: Scope,
	ctx: Context,
): Promise<{ readonly rows: Listed[]; readonly more: boolean }> {
	const all = `is:pr ${SCOPES[scope]} archived:false sort:updated-desc`;
	const ask = (who: string) => graphql(LIST_QUERY, { query: `${all} ${who}` }, ctx);
	const [asked, mine, others] = await Promise.all([
		ask("review-requested:@me"),
		ask("author:@me"),
		ask("involves:@me -author:@me -review-requested:@me"),
	]);
	return listedOf({ asked, mine, others });
}

export async function readPull({ repo, number }: PullRef, ctx: Context): Promise<Pull> {
	const [owner, name] = repo.split("/");
	const pull = pullOf(repo, number, await graphql(PULL_QUERY, { owner, name, number }, ctx));
	if (pull === undefined) throw refused(`no pull request ${repo}#${number}`);
	return pull;
}

const FILES_ASKED = 100;

export async function readFiles(
	{ repo, number }: PullRef,
	page: number,
	ctx: Context,
): Promise<{ readonly files: PullFile[]; readonly more: boolean }> {
	const files = filesOf(
		await api([`repos/${repo}/pulls/${number}/files?per_page=${FILES_ASKED}&page=${page}`], undefined, ctx),
	);
	return { files, more: files.length === FILES_ASKED };
}

const VERDICTS = { comment: "COMMENT", approve: "APPROVE", changes: "REQUEST_CHANGES" } as const;
const SIDES = { old: "LEFT", new: "RIGHT" } as const;

const noteOf = ({ path, side, line, from, body }: LineNote) => ({
	path,
	body,
	line,
	side: SIDES[side],
	...(from === undefined || from === line ? {} : { startLine: from, startSide: SIDES[side] }),
});

export async function act({ repo, number }: PullRef, id: string, done: Act, ctx: Context): Promise<void> {
	const send = (query: string, input: Record<string, unknown>) => graphql(query, { input }, ctx);
	switch (done.kind) {
		case "comment":
			await send(MUTATIONS.comment, { subjectId: id, body: done.body });
			return;
		case "review":
			await send(MUTATIONS.review, {
				pullRequestId: id,
				commitOID: done.sha,
				event: VERDICTS[done.verdict],
				body: done.body,
				threads: done.notes.map(noteOf),
			});
			return;
		case "reply":
			// GraphQL would leave it in a review nobody submitted.
			await api(
				["-X", "POST", `repos/${repo}/pulls/${number}/comments/${done.to}/replies`],
				{ body: done.body },
				ctx,
			);
			return;
		case "resolve":
			await send(done.resolved ? MUTATIONS.resolve : MUTATIONS.unresolve, { threadId: done.thread });
			return;
		case "merge":
			await send(MUTATIONS.merge, {
				pullRequestId: id,
				mergeMethod: done.method.toUpperCase(),
				expectedHeadOid: done.sha,
			});
			return;
		case "auto":
			await (done.on
				? send(MUTATIONS.autoOn, {
						pullRequestId: id,
						mergeMethod: done.method.toUpperCase(),
						expectedHeadOid: done.sha,
					})
				: send(MUTATIONS.autoOff, { pullRequestId: id }));
			return;
		case "updateBranch":
			await send(MUTATIONS.updateBranch, { pullRequestId: id, expectedHeadOid: done.sha });
			return;
		case "ready":
			await send(done.ready ? MUTATIONS.ready : MUTATIONS.draft, { pullRequestId: id });
			return;
		case "open":
			await send(done.open ? MUTATIONS.reopen : MUTATIONS.close, { pullRequestId: id });
			return;
	}
}
