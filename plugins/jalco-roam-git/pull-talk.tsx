// What people and apps said, as the Summary, the Timeline and the Code tab draw it: a remark's card, and a review
// thread with its answers, a reply and Resolve.

import { usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import { Hunk } from "./diff.tsx";
import { Html, plain } from "./html.tsx";
import { cn } from "./cn.ts";
import { CheckIcon, ChevronDownIcon, FileCode2Icon, Undo2Icon } from "./drawn/icons.js";
import { Button, Card, Collapsible, Spinner, Textarea } from "./primitives.web.ts";
import { VERDICTS, When, Who } from "./people.tsx";
import type { Pull, PullReview, PullThread, Remark } from "./pulls.ts";
import { type Doing, keyOf, WordsSlot } from "./pulls-data.ts";
import type { Said } from "./talk.ts";

export type PullShown = { readonly pull: Pull; readonly doing: Doing };

/** A box for words kept until they are sent. Cmd+Enter sends. */
export function Words({
	part,
	label,
	send,
	busy,
	onSend,
	onCancel,
	before,
	empty = false,
}: {
	readonly part: string;
	readonly label: string;
	readonly send: string;
	readonly busy: boolean;
	/** Answers whether they went out: only then are they let go. */
	readonly onSend: (words: string) => Promise<boolean> | boolean;
	readonly onCancel?: () => void;
	readonly before?: ReactNode;
	/** May be sent without words. */
	readonly empty?: boolean;
}) {
	const [text, setText] = usePageSlot(WordsSlot, part);
	const ready = !busy && (empty || text.trim() !== "");
	const submit = async () => {
		if (ready && (await onSend(text.trim()))) setText("");
	};
	return (
		<div className="flex flex-col gap-2">
			<Textarea
				aria-label={label}
				className="max-h-60 min-h-16 bg-background text-base md:text-sm"
				onChange={(event) => setText(event.target.value)}
				onKeyDown={(event) => {
					if (event.nativeEvent.isComposing) return;
					if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
						event.preventDefault();
						void submit();
					}
				}}
				placeholder={label}
				value={text}
			/>
			<div className="flex flex-wrap items-center justify-end gap-2">
				{before}
				{onCancel !== undefined && (
					<Button onClick={onCancel} size="small" variant="ghost">
						Cancel
					</Button>
				)}
				<Button disabled={!ready} onClick={() => void submit()} size="small">
					{busy && <Spinner />}
					{send}
				</Button>
			</div>
		</div>
	);
}

function Head({ remark, children }: { readonly remark: Remark; readonly children?: ReactNode }) {
	return (
		<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
			<Who actor={remark.author} />
			{children}
			{remark.url === null ? (
				<When at={remark.at} />
			) : (
				<a
					className="hover:text-foreground hover:underline"
					href={remark.url}
					rel="noopener noreferrer"
					target="_blank"
				>
					<When at={remark.at} />
				</a>
			)}
		</div>
	);
}

export function Verdict({ review }: { readonly review: Pick<PullReview, "state" | "stale"> }) {
	const [Icon, words, tone] = VERDICTS[review.state];
	return (
		<span className={cn("inline-flex items-center gap-1 font-medium", review.stale ? "text-muted-foreground" : tone)}>
			<Icon aria-hidden className="size-3.5" />
			{words}
			{review.stale && review.state !== "commented" && <span className="font-normal">before the last commits</span>}
		</span>
	);
}

/** A long comment starts folded: a bot's report would push everything else away. */
const LONG = 6_000;

function Body({ html }: { readonly html: string }) {
	const [whole, setWhole] = useState(html.length <= LONG);
	if (html.trim() === "") return null;
	return (
		<>
			<div className={cn(!whole && "max-h-64 overflow-hidden [mask-image:linear-gradient(black_75%,transparent)]")}>
				<Html html={html} />
			</div>
			{html.length > LONG && (
				<Button
					className="mt-1 -ml-2 text-muted-foreground"
					onClick={() => setWhole(!whole)}
					size="tiny"
					variant="ghost"
				>
					{whole ? "Show less" : "Show all of it"}
				</Button>
			)}
		</>
	);
}

/** What was said on its own, or with a review. */
export function RemarkCard({ remark, review }: { readonly remark: Remark; readonly review?: PullReview | undefined }) {
	return (
		<Card.Root asChild className="overflow-visible" flush variant="outline">
		<article>
			<div className="rounded-t-lg bg-muted/40 px-3 py-2">
				<Head remark={remark}>{review !== undefined && <Verdict review={review} />}</Head>
			</div>
			{remark.html.trim() !== "" && (
				<div className="px-3 py-2.5">
					<Body html={remark.html} />
				</div>
			)}
		</article>
		</Card.Root>
	);
}

/** A review thread: folded once it is resolved. `inCode`: under its own line, so neither file nor lines are repeated. */
export function ThreadCard({
	thread,
	pull,
	doing,
	inCode = false,
}: PullShown & { readonly thread: PullThread; readonly inCode?: boolean }) {
	const [open, setOpen] = useState(!thread.resolved);
	const [replying, setReplying] = useState(false);
	const [asked, setAsked] = useState<"reply" | "resolve">();
	const first = thread.remarks[0]!;
	const busy = (what: "reply" | "resolve") => asked === what && doing.pending === what;
	return (
		<Collapsible.Root asChild onOpenChange={setOpen} open={open}>
			<Card.Root asChild className="overflow-visible bg-background" flush variant="outline">
			<article>
				<Collapsible.Trigger className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-left text-xs text-muted-foreground hover:text-foreground">
					{open && !inCode ? (
						<>
							<FileCode2Icon aria-hidden className="size-3.5 shrink-0" />
							<span className="min-w-0 truncate font-mono" dir="rtl" title={thread.path}>
								<bdi>{thread.line === null ? thread.path : `${thread.path}:${thread.line}`}</bdi>
							</span>
						</>
					) : open ? (
						<span>
							{thread.remarks.length === 1 ? "1 comment" : `${thread.remarks.length + thread.more} comments`}
						</span>
					) : (
						<>
							<Who actor={first.author} className="shrink-0" />
							<span className="min-w-0 truncate">{plain(first.html)}</span>
						</>
					)}
					<span className="ml-auto flex shrink-0 items-center gap-2">
						{thread.outdated && <span>Outdated</span>}
						{thread.resolved && (
							<span className="flex items-center gap-1 text-success">
								<CheckIcon aria-hidden className="size-3.5" />
								Resolved
							</span>
						)}
						<ChevronDownIcon aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-180")} />
					</span>
				</Collapsible.Trigger>
				<Collapsible.Content>
					{!inCode && thread.hunk !== "" && <Hunk text={thread.hunk} />}
					<div className="flex flex-col gap-3 px-3 py-2.5">
						{thread.remarks.map((remark, at) => (
							<div
								className={cn("flex min-w-0 flex-col gap-1.5", at > 0 && "border-t border-border pt-3")}
								key={remark.id}
							>
								<Head remark={remark} />
								<Body html={remark.html} />
							</div>
						))}
						{thread.more > 0 && first.url !== null && (
							<a
								className="text-xs text-muted-foreground hover:underline"
								href={first.url}
								rel="noopener noreferrer"
								target="_blank"
							>
								{thread.more} more on GitHub
							</a>
						)}
						{replying ? (
							<Words
								busy={busy("reply")}
								label="Reply"
								onCancel={() => setReplying(false)}
								onSend={async (body) => {
									setAsked("reply");
									const sent = await doing.run({ kind: "reply", to: first.number, body });
									if (sent) setReplying(false);
									return sent;
								}}
								part={`${keyOf(pull)}:${thread.id}`}
								send="Reply"
							/>
						) : (
							<div className="-ml-2 flex gap-1">
								{thread.canReply && (
									<Button onClick={() => setReplying(true)} size="tiny" variant="ghost">
										Reply
									</Button>
								)}
								{thread.canResolve && (
									<Button
										disabled={doing.pending !== undefined}
										onClick={async () => {
											setAsked("resolve");
											if (
												(await doing.run({
													kind: "resolve",
													thread: thread.id,
													resolved: !thread.resolved,
												})) &&
												!thread.resolved
											)
												setOpen(false);
										}}
										size="tiny"
										variant="ghost"
									>
										{busy("resolve") ? <Spinner /> : thread.resolved ? <Undo2Icon /> : <CheckIcon />}
										{thread.resolved ? "Reopen" : "Resolve"}
									</Button>
								)}
							</div>
						)}
					</div>
				</Collapsible.Content>
			</article>
			</Card.Root>
		</Collapsible.Root>
	);
}

export function SaidCard({ said, pull, doing }: PullShown & { readonly said: Said }) {
	if (said.kind === "thread") return <ThreadCard doing={doing} pull={pull} thread={said.thread} />;
	return said.kind === "review" ? (
		<RemarkCard remark={said.review} review={said.review} />
	) : (
		<RemarkCard remark={said.remark} />
	);
}
