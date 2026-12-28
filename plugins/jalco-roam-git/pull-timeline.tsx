// The Timeline: everything that happened, in order, along one line.

import { type ReactNode, useMemo } from "react";
import { GitCommitHorizontalIcon, MessageSquareIcon } from "./drawn/icons.js";
import { Avatar, RunMark, StateGlyph, VERDICTS, When, Who } from "./people.tsx";
import { type PullShown, SaidCard } from "./pull-talk.tsx";
import type { Actor, Happened } from "./pulls.ts";
import { type Event, timeline } from "./talk.ts";

/** One step: its icon on the line, what happened beside it. */
function Step({ icon, children }: { readonly icon: ReactNode; readonly children: ReactNode }) {
	return (
		<li className="relative flex min-w-0 gap-3 pb-5">
			<span className="z-10 mt-0.5 flex size-7 shrink-0 items-center justify-center bg-background text-muted-foreground [&>svg]:size-3.5">
				{icon}
			</span>
			<div className="min-w-0 flex-1 pt-1.5 text-xs">{children}</div>
		</li>
	);
}

const WORDS: Record<Happened["kind"], (what: string) => ReactNode> = {
	merged: (what) => (
		<>
			merged it into <Code>{what}</Code>
		</>
	),
	closed: () => "closed it",
	reopened: () => "reopened it",
	ready: () => "marked it ready for review",
	draft: () => "made it a draft",
	forced: (what) => (
		<>
			force-pushed to <Code>{what}</Code>
		</>
	),
	asked: (what) => (
		<>
			asked <span className="font-medium text-foreground">{what}</span> for a review
		</>
	),
	labeled: (what) => (
		<>
			added the label <span className="font-medium text-foreground">{what}</span>
		</>
	),
	renamed: (what) => (
		<>
			renamed it to <span className="font-medium text-foreground">{what}</span>
		</>
	),
	auto: () => "turned on auto-merge",
	deleted: (what) => (
		<>
			deleted the branch <Code>{what}</Code>
		</>
	),
};

function Code({ children }: { readonly children: ReactNode }) {
	return <code className="font-mono text-[11px] wrap-anywhere">{children}</code>;
}

const GLYPHS = { merged: "merged", closed: "closed", reopened: "open", ready: "open", draft: "draft" } as const;
const RUNS = { passing: "pass", failing: "fail", running: "running" } as const;

function SaidStep({ said, pull, doing }: PullShown & { readonly said: Extract<Event, { kind: "said" }>["said"] }) {
	const [Icon] = said.kind === "review" ? VERDICTS[said.review.state] : [MessageSquareIcon];
	return (
		<Step icon={<Icon aria-hidden />}>
			<div className="-mt-1.5">
				<SaidCard doing={doing} pull={pull} said={said} />
			</div>
		</Step>
	);
}

export function Timeline({ pull, doing }: PullShown) {
	const events = useMemo(() => timeline(pull), [pull]);
	const cut = pull.commitsMore || pull.remarksMore || pull.reviewsMore || pull.threadsMore;
	return (
		<div className="px-4 pt-4 pb-16">
			{cut && pull.url !== null && (
				<p className="mb-4 text-xs text-muted-foreground">
					The latest of it.{" "}
					<a className="underline" href={pull.url} rel="noopener noreferrer" target="_blank">
						The rest is on GitHub
					</a>
				</p>
			)}
			<ol className="relative before:absolute before:inset-y-2 before:left-3.5 before:w-px before:bg-border">
				{events.map((event) => {
					switch (event.kind) {
						case "opened":
							return (
								<Step icon={<StateGlyph state="open" />} key={event.id}>
									<Line actor={pull.author} at={pull.createdAt}>
										opened it
									</Line>
								</Step>
							);
						case "commit": {
							const { commit } = event;
							const checks = commit.checks === "none" ? undefined : RUNS[commit.checks];
							return (
								<Step icon={<GitCommitHorizontalIcon aria-hidden />} key={event.id}>
									<div className="flex min-w-0 items-center gap-2">
										<Avatar actor={commit.author} />
										{commit.url === null ? (
											<span className="truncate font-medium">{commit.title}</span>
										) : (
											<a
												className="truncate font-medium hover:underline"
												href={commit.url}
												rel="noopener noreferrer"
												target="_blank"
												title={commit.title}
											>
												{commit.title}
											</a>
										)}
										<span className="ml-auto flex shrink-0 items-center gap-2 text-muted-foreground">
											{checks !== undefined && <RunMark state={checks} />}
											<Code>{commit.sha.slice(0, 7)}</Code>
											<When at={commit.at} />
										</span>
									</div>
								</Step>
							);
						}
						case "happened": {
							const { happened } = event;
							const glyph = happened.kind in GLYPHS ? GLYPHS[happened.kind as keyof typeof GLYPHS] : undefined;
							return (
								<Step
									icon={
										glyph === undefined ? (
											<span className="size-1.5 rounded-full bg-muted-foreground" />
										) : (
											<StateGlyph state={glyph} />
										)
									}
									key={event.id}
								>
									<Line actor={happened.actor} at={happened.at}>
										{WORDS[happened.kind](happened.what)}
									</Line>
								</Step>
							);
						}
						case "said":
							return <SaidStep doing={doing} key={event.id} pull={pull} said={event.said} />;
					}
				})}
			</ol>
		</div>
	);
}

function Line({
	actor,
	at,
	children,
}: {
	readonly actor: Actor;
	readonly at: Happened["at"];
	readonly children: ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-muted-foreground">
			<Who actor={actor} />
			<span className="wrap-anywhere">{children}</span>
			<When at={at} className="ml-1" />
		</div>
	);
}
