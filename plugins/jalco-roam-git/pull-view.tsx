// One pull request, on the pull requests page and beside a chat: its head, what can be done to it, and its Summary,
// Timeline and Code. After T3 Code's pull request panel.

import { usePopup } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import { cn } from "./cn.ts";
import { ArrowLeftIcon, FileDiffIcon, LockIcon, RefreshCwIcon } from "./drawn/icons.js";
import { Button, ErrorLine, Popover, Skeleton, Tabs } from "./primitives.web.ts";
import { DiffStat, Facts, RunMark, StateGlyph, When, Who } from "./people.tsx";
import { Actions, Composer } from "./pull-actions.tsx";
import { CodeTab } from "./pull-code.tsx";
import { Runs, Summary } from "./pull-summary.tsx";
import { Timeline } from "./pull-timeline.tsx";
import type { Pull, PullRef } from "./pulls.ts";
import { type Fresh, type Hub, keyOf, PullSlot, useDoing, useFresh } from "./pulls-data.ts";
import { isTab, TABS, type Tab } from "./pulls-route.ts";
import { summed } from "./talk.ts";

/** Often while something is moving on GitHub, seldom otherwise. */
function pace(pull: Pull | undefined): number {
	if (pull?.state !== "open" && pull?.state !== "draft") return 300_000;
	if (pull.merge.standing === "unknown") return 8_000;
	return pull.runs.some((run) => run.state === "running") ? 20_000 : 60_000;
}

export function PullView({
	hub,
	pullRef,
	onBack,
	onChanged,
	control,
	tab: given,
	onTab,
}: {
	readonly hub: Hub;
	readonly pullRef: PullRef;
	/** Goes back to the list, where it covers it. */
	readonly onBack?: () => void;
	readonly onChanged?: () => void;
	/** What the place it shows in adds under the head: the watch, beside a chat. */
	readonly control?: ReactNode;
	readonly tab?: Tab | undefined;
	readonly onTab?: (tab: Tab) => void;
}) {
	const [every, setEvery] = useState(60_000);
	const pull = useFresh(
		PullSlot,
		keyOf(pullRef),
		hub,
		(hub, ctx) => hub.pull({ repo: pullRef.repo, number: pullRef.number }, ctx),
		every,
	);
	const next = pace(pull.value);
	if (pull.value !== undefined && next !== every) setEvery(next);
	const [own, setOwn] = useState<Tab>("summary");
	const tab = given ?? own;
	const back =
		onBack === undefined ? null : (
			<Button
				aria-label="Back to the list"
				className="-ml-1.5 text-muted-foreground @3xl/pulls:hidden"
				onClick={onBack}
				iconOnly size="small"
				variant="ghost"
			>
				<ArrowLeftIcon />
			</Button>
		);
	if (pull.value === undefined)
		return (
			<div
				className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 bg-background p-4 font-sans text-sm"
				data-pull={keyOf(pullRef)}
			>
				<div className="flex items-center gap-2 text-xs text-muted-foreground">
					{back}
					<span className="font-mono">{keyOf(pullRef)}</span>
				</div>
				{pull.error === undefined ? (
					<div aria-label="Reading the pull request" className="flex flex-col gap-3" role="status">
						<Skeleton className="h-5 w-3/4" />
						<Skeleton className="h-4 w-1/2" />
						<Skeleton className="h-8 w-52" />
						<Skeleton className="h-40 w-full" />
					</div>
				) : (
					<>
						<ErrorLine text={pull.error} />
						<Button className="self-start" onClick={pull.refresh} size="small" variant="outline">
							Try again
						</Button>
					</>
				)}
			</div>
		);
	return (
		<Shown
			back={back}
			control={control}
			fresh={pull}
			hub={hub}
			key={pull.value.id}
			onChanged={onChanged}
			onTab={onTab ?? setOwn}
			pull={pull.value}
			tab={tab}
		/>
	);
}

function Shown({
	pull,
	fresh,
	hub,
	back,
	control,
	tab,
	onTab,
	onChanged,
}: {
	readonly pull: Pull;
	readonly fresh: Fresh<Pull>;
	readonly hub: Hub;
	readonly back: ReactNode;
	readonly control: ReactNode;
	readonly tab: Tab;
	readonly onTab: (tab: Tab) => void;
	readonly onChanged: (() => void) | undefined;
}) {
	const doing = useDoing(hub, pull, () => {
		fresh.refresh();
		onChanged?.();
	});
	const name = (
		<span className="truncate">
			{pull.repo} <span className="text-foreground">#{pull.number}</span>
		</span>
	);
	return (
		<div
			className="@container/pull relative flex min-h-0 min-w-0 flex-1 flex-col bg-background font-sans text-sm text-foreground"
			data-pull={keyOf(pull)}
		>
			<header className="shrink-0 border-b border-border">
				<div className="px-4 pt-2.5 pb-3">
					<div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1.5">
						<div className="flex min-w-0 flex-1 basis-44 items-center gap-2 font-mono text-xs text-muted-foreground">
							{back}
							<StateGlyph state={pull.state} />
							{pull.url === null ? (
								name
							) : (
								<a
									className="min-w-0 truncate hover:underline"
									href={pull.url}
									rel="noopener noreferrer"
									target="_blank"
									title="Open on GitHub"
								>
									{name}
								</a>
							)}
							{pull.private && <LockIcon aria-label="Private" className="size-3 shrink-0" role="img" />}
							<Button
								aria-label="Refresh"
								className="shrink-0"
								disabled={fresh.reading}
								onClick={fresh.refresh}
								iconOnly size="tiny"
								title="Refresh"
								variant="ghost"
							>
								<RefreshCwIcon className={cn(fresh.reading && "animate-spin")} />
							</Button>
						</div>
						<Actions doing={doing} pull={pull} />
					</div>
					<h1 className="mt-2 text-base leading-snug font-semibold text-pretty wrap-anywhere select-text">
						{pull.title}
					</h1>
					<Facts className="mt-1.5 text-xs text-muted-foreground">
						<Who actor={pull.author} />
						<span className="flex items-center gap-1">
							Updated <When at={pull.updatedAt} />
						</span>
					</Facts>
					<div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
						<span className="flex min-w-0 max-w-full items-center gap-1.5 font-mono">
							<span className="max-w-[40%] shrink-0 truncate" title={pull.base}>
								{pull.base}
							</span>
							<ArrowLeftIcon aria-label="takes the changes from" className="size-3.5 shrink-0" />
							<span className="truncate" title={pull.head}>
								{pull.head}
							</span>
						</span>
						<span className="ml-auto flex shrink-0 items-center gap-2 tabular-nums">
							<FileDiffIcon aria-hidden className="size-3.5" />
							{pull.files}
							<DiffStat additions={pull.additions} deletions={pull.deletions} />
						</span>
					</div>
					{control !== undefined && control !== null && <div className="mt-3">{control}</div>}
				</div>
				{(doing.error ?? fresh.error) !== undefined && (
					<div className="px-4 pb-3">
						<ErrorLine text={doing.error ?? fresh.error} />
					</div>
				)}
				<div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-2">
					<Tabs.Root onValueChange={(value: string) => isTab(value) && onTab(value)} value={tab}>
						<Tabs.List>
							{(Object.keys(TABS) as Tab[]).map((each) => (
								<Tabs.Trigger className="px-2.5" key={each} value={each}>
									{TABS[each]}
								</Tabs.Trigger>
							))}
						</Tabs.List>
					</Tabs.Root>
					<Checks pull={pull} />
				</div>
			</header>
			<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" key={tab}>
				{tab === "summary" ? (
					<Summary doing={doing} pull={pull} />
				) : tab === "timeline" ? (
					<Timeline doing={doing} pull={pull} />
				) : (
					<CodeTab doing={doing} hub={hub} pull={pull} />
				)}
			</div>
			<Composer doing={doing} pull={pull} />
		</div>
	);
}

/** The checks in a few words, from any tab; a press lists them. */
function Checks({ pull }: { readonly pull: Pull }) {
	const popup = usePopup();
	const checks = summed(pull.runs);
	if (checks === undefined) return null;
	return (
		<Popover.Root onOpenChange={popup.onOpenChange} open={popup.open}>
			<Popover.Trigger asChild>
				<Button aria-label={`Checks: ${checks.words}`} className="ml-auto min-w-0" size="small" variant="ghost">
					<RunMark state={checks.state} />
					<span className="truncate">{checks.words}</span>
				</Button>
			</Popover.Trigger>
			<Popover.Content data-ui="roam-git" align="end" className="max-h-80 w-[min(26rem,calc(100vw-2rem))] overflow-y-auto font-sans">
				<Runs pull={pull} />
			</Popover.Content>
		</Popover.Root>
	);
}
