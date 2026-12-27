// The Summary: who reviews it and what they said, whether it can merge, its description, its checks and its comments.

import { usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import { Html } from "./html.tsx";
import {
	ArrowDownUpIcon,
	ArrowUpRightIcon,
	Button,
	ChevronRightIcon,
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
	cn,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
	GitMergeIcon,
	ListFilterIcon,
	Menu,
	TagIcon,
	UsersIcon,
} from "./kit/kit.js";
import { Avatar, Faces, LabelChip, RUN_WORDS, RunMark, VERDICTS } from "./people.tsx";
import { type PullShown, SaidCard } from "./pull-talk.tsx";
import type { Pull, Run } from "./pulls.ts";
import { BotsSlot, NewestSlot, ResolvedSlot } from "./pulls-data.ts";
import { authorOf, blocked, type Reviewer, ranked, reviewersOf, said, settled, speakers, summed } from "./talk.ts";

function Meta({
	icon,
	label,
	children,
}: {
	readonly icon: ReactNode;
	readonly label: string;
	readonly children: ReactNode;
}) {
	return (
		<div className="grid min-h-6 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 text-xs">
			<span className="flex items-center gap-1.5 text-muted-foreground [&_svg]:size-3.5">
				{icon}
				{label}
			</span>
			<span className="flex min-w-0 flex-wrap items-center gap-1.5">{children}</span>
		</div>
	);
}

const WAITING = "Waiting for a review";
const RINGS = {
	approved: "ring-success",
	changesRequested: "ring-destructive",
	dismissed: "ring-muted-foreground",
	commented: "ring-border",
	waiting: "ring-warning",
} as const;

/** A reviewer, an app too: their picture ringed in their verdict, which is said beside it. */
function ReviewerFace({ reviewer }: { readonly reviewer: Reviewer }) {
	const { actor, verdict, stale } = reviewer;
	const [Icon, words, tone] = verdict === "waiting" ? [undefined, WAITING, "text-warning"] : VERDICTS[verdict];
	const name = `${actor.login}: ${words}${stale ? " before the last commits" : ""}`;
	return (
		<span
			aria-label={name}
			className={cn(
				"inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-muted/50 py-0.5 pr-2 pl-0.5",
				stale && "opacity-60",
			)}
			role="img"
			title={name}
		>
			<Avatar actor={actor} className={cn("size-5 ring-2", RINGS[verdict])} />
			<span className="max-w-32 min-w-0 truncate">{actor.login}</span>
			{Icon === undefined ? (
				<span className="size-1.5 rounded-full bg-warning" />
			) : (
				<Icon className={cn("size-3.5", tone)} />
			)}
		</span>
	);
}

export function Section({
	title,
	extra,
	beside,
	children,
}: {
	readonly title: string;
	readonly extra?: ReactNode;
	readonly beside?: ReactNode;
	readonly children: ReactNode;
}) {
	const [open, setOpen] = useState(true);
	return (
		<Collapsible asChild onOpenChange={setOpen} open={open}>
			<section aria-label={title}>
				<div className="sticky top-0 z-10 flex min-h-10 items-center gap-2 bg-background pr-3">
					<CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-1.5 px-4 py-2.5 text-left text-xs font-medium text-muted-foreground hover:text-foreground">
						<span className="shrink-0">{title}</span>
						<ChevronRightIcon
							aria-hidden
							className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-90")}
						/>
						{extra}
					</CollapsibleTrigger>
					{open && beside}
				</div>
				<CollapsibleContent>
					<div className="px-4 pb-4">{children}</div>
				</CollapsibleContent>
			</section>
		</Collapsible>
	);
}

function took(seconds: number): string {
	if (seconds < 60) return `${seconds}s`;
	const minutes = Math.floor(seconds / 60);
	return minutes < 60 ? `${minutes}m ${seconds % 60}s` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function RunRow({ run }: { readonly run: Run }) {
	const inner = (
		<>
			<RunMark state={run.state} />
			{run.app !== null && <Avatar actor={{ login: run.app.name, avatar: run.app.avatar, bot: true }} />}
			<span className="min-w-0 truncate">{run.name}</span>
			{run.workflow !== "" && run.workflow !== run.name && (
				<span className="min-w-0 shrink-[2] truncate text-muted-foreground">{run.workflow}</span>
			)}
			<span className="ml-auto flex shrink-0 items-center gap-2 text-muted-foreground tabular-nums">
				{run.required && <span className="rounded border border-border px-1 text-[10px] leading-4">Required</span>}
				{run.took !== null && run.state !== "skipped" ? took(run.took) : RUN_WORDS[run.state]}
				{run.url !== null && <ArrowUpRightIcon aria-hidden className="size-3.5" />}
			</span>
		</>
	);
	const look = "flex min-h-8 min-w-0 items-center gap-2 rounded-md px-2 text-xs";
	const name = `${run.name}: ${RUN_WORDS[run.state]}${run.app === null ? "" : `, ${run.app.name}`}`;
	return (
		<li data-run={run.state}>
			{run.url === null ? (
				<div aria-label={name} className={look} role="group">
					{inner}
				</div>
			) : (
				<a
					aria-label={name}
					className={cn(look, "hover:bg-muted/60")}
					href={run.url}
					rel="noopener noreferrer"
					target="_blank"
				>
					{inner}
				</a>
			)}
		</li>
	);
}

/** The checks, those which need a look first; where some do, the ones done are folded away. */
export function Runs({ pull }: { readonly pull: Pull }) {
	const [all, setAll] = useState(false);
	const runs = ranked(pull.runs);
	const loud = runs.filter((run) => run.state === "fail" || run.state === "running");
	const folds = loud.length > 0 && loud.length < runs.length;
	const more = pull.runsMore && pull.url !== null;
	if (runs.length === 0) return <p className="text-xs text-muted-foreground">No checks ran.</p>;
	return (
		<>
			<ul className="-mx-2">
				{(folds && !all ? loud : runs).map((run) => (
					<RunRow key={`${run.workflow}\n${run.name}`} run={run} />
				))}
			</ul>
			{folds && (
				<Button className="-ml-2 text-muted-foreground" onClick={() => setAll(!all)} size="xs" variant="ghost">
					{all ? "Show less" : `Show ${runs.length - loud.length} done`}
				</Button>
			)}
			{more && (
				<a
					className="text-xs text-muted-foreground underline"
					href={`${pull.url}/checks`}
					rel="noopener noreferrer"
					target="_blank"
				>
					More on GitHub
				</a>
			)}
		</>
	);
}

const PAGE = 15;

export function Summary({ pull, doing }: PullShown) {
	const [bots, setBots] = usePageSlot(BotsSlot);
	const [resolved, setResolved] = usePageSlot(ResolvedSlot);
	const [newest, setNewest] = usePageSlot(NewestSlot);
	const [shown, setShown] = useState(PAGE);
	const reviewers = reviewersOf(pull);
	const why = blocked(pull);
	const checks = summed(pull.runs);
	const all = said(pull);
	const kept = all.filter((each) => (bots || !authorOf(each).bot) && (resolved || !settled(each)));
	const ordered = newest ? [...kept].reverse() : kept;
	const cut = pull.remarksMore || pull.reviewsMore || pull.threadsMore;
	return (
		<div className="pb-16">
			<div className="flex flex-col gap-2 px-4 pt-3 pb-1">
				<Meta icon={<UsersIcon />} label="Reviewers">
					{reviewers.length === 0 ? (
						<span className="text-muted-foreground">None</span>
					) : (
						reviewers.map((each) => <ReviewerFace key={each.actor.login} reviewer={each} />)
					)}
				</Meta>
				{pull.labels.length > 0 && (
					<Meta icon={<TagIcon />} label="Labels">
						{pull.labels.map((label) => (
							<LabelChip key={label.name} label={label} />
						))}
					</Meta>
				)}
				{(pull.state === "open" || pull.state === "draft") && (
					<Meta icon={<GitMergeIcon />} label="Merge">
						{pull.merge.auto ? (
							"GitHub merges it once it may"
						) : why === undefined ? (
							<span className="text-success">Ready</span>
						) : (
							<span className="min-w-0 wrap-anywhere">{why}</span>
						)}
						{pull.merge.standing === "behind" && pull.can.updateBranch && (
							<Button
								disabled={doing.pending !== undefined}
								onClick={() => void doing.run({ kind: "updateBranch", sha: pull.sha })}
								size="xs"
								variant="outline"
							>
								Update branch
							</Button>
						)}
					</Meta>
				)}
			</div>
			<Section title="Description">
				{pull.html.trim() === "" ? (
					<p className="text-xs text-muted-foreground">No description.</p>
				) : (
					<Html html={pull.html} />
				)}
			</Section>
			<Section
				extra={
					checks !== undefined && (
						<span className="flex items-center gap-1 font-normal">
							<RunMark state={checks.state} />
							{checks.words}
						</span>
					)
				}
				title="Checks"
			>
				<Runs pull={pull} />
			</Section>
			<Section
				beside={
					all.length > 1 && (
						<>
							<Menu>
								<DropdownMenuTrigger asChild>
									<Button
										aria-label="Which comments show"
										className="text-muted-foreground"
										size="xs"
										variant="ghost"
									>
										<ListFilterIcon />
										{kept.length < all.length && `${all.length - kept.length} hidden`}
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end" className="w-auto">
									<DropdownMenuCheckboxItem checked={bots} onCheckedChange={setBots}>
										From apps
									</DropdownMenuCheckboxItem>
									<DropdownMenuCheckboxItem checked={resolved} onCheckedChange={setResolved}>
										Resolved
									</DropdownMenuCheckboxItem>
								</DropdownMenuContent>
							</Menu>
							<Button
								className="text-muted-foreground"
								onClick={() => setNewest(!newest)}
								size="xs"
								variant="ghost"
							>
								<ArrowDownUpIcon />
								{newest ? "Newest" : "Oldest"}
							</Button>
						</>
					)
				}
				extra={
					<>
						<span className="font-normal tabular-nums">{all.length}</span>
						<span className="hidden @md/pull:inline-flex">
							<Faces actors={speakers(all)} label="From" />
						</span>
					</>
				}
				title="Comments"
			>
				{cut && pull.url !== null && (
					<p className="mb-3 text-xs text-muted-foreground">
						The latest ones.{" "}
						<a className="underline" href={pull.url} rel="noopener noreferrer" target="_blank">
							The rest is on GitHub
						</a>
					</p>
				)}
				{kept.length === 0 ? (
					<p className="text-xs text-muted-foreground">
						{all.length === 0 ? "No comments yet." : "All of them are hidden by the filter."}
					</p>
				) : (
					<div className="flex flex-col gap-3">
						{ordered.slice(0, shown).map((each) => (
							<SaidCard doing={doing} key={each.id} pull={pull} said={each} />
						))}
						{ordered.length > shown && (
							<Button onClick={() => setShown(shown + PAGE)} size="sm" variant="outline">
								Show {Math.min(PAGE, ordered.length - shown)} more
							</Button>
						)}
					</div>
				)}
			</Section>
		</div>
	);
}
