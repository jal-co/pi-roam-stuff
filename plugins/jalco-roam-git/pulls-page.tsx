// The pull requests page: the person's pull requests by why they are here, and the one they picked beside them.

import type { ThingViewProps } from "@earendil-works/pi-roam/v1/web";
import { useDeferredValue, useMemo, useState } from "react";
import { cn } from "./cn.ts";
import { CircleCheckIcon, CircleDotIcon, EyeIcon, LockIcon, PenLineIcon, RefreshCwIcon, TriangleAlertIcon, UserCheckIcon, UserRoundIcon, UserRoundXIcon } from "./drawn/icons.js";
import { Button, Empty, ErrorLine, Input, Item, Skeleton, Tabs } from "./primitives.web.ts";
import { Avatar, DiffStat, LabelChip, RunMark, StateGlyph, When } from "./people.tsx";
import { PullView } from "./pull-view.tsx";
import type { Group, Listed, PullRef, PullsKind, Scope } from "./pulls.ts";
import { type Hub, keyOf, ListSlot, useFresh, useHub } from "./pulls-data.ts";
import { matches, type PullsRoute } from "./pulls-route.ts";

export function PullsPage({ route }: ThingViewProps<typeof PullsKind, readonly [], PullsRoute>) {
	const hub = useHub();
	return (
		<div data-ui="roam-git" style={{ display: "contents" }}>
			{hub === null ? (
				<Empty.Root>
						<Empty.Description>Only an admin of this Pi may see its pull requests.</Empty.Description>
					
				</Empty.Root>
			) : (
				<Page hub={hub} onPick={route.go} onTab={route.replace} picked={route.value} />
			)}
		</div>
	);
}

const EVERY = 120_000;

function Page({
	hub,
	picked,
	onPick,
	onTab,
}: {
	readonly hub: Hub | undefined;
	readonly picked: PullsRoute;
	readonly onPick: (to: PullsRoute) => void;
	readonly onTab: (to: PullsRoute) => void;
}) {
	const [scope, setScope] = useState<Scope>("open");
	const [typed, setTyped] = useState("");
	const words = useDeferredValue(typed);
	const list = useFresh(ListSlot, scope, hub, (hub, ctx) => hub.list({ scope }, ctx), EVERY);
	const rows = useMemo(() => (list.value?.rows ?? []).filter((row) => matches(row, words)), [list.value, words]);
	return (
		<div className="@container/pulls flex min-h-0 min-w-0 flex-1 bg-background font-sans text-sm text-foreground">
			<div
				className={cn(
					"@container/list min-h-0 min-w-0 flex-1 flex-col",
					picked === undefined
						? "flex"
						: "hidden @3xl/pulls:flex @3xl/pulls:max-w-[26rem] @3xl/pulls:min-w-72 @3xl/pulls:border-r @3xl/pulls:border-border",
				)}
			>
				<div className="flex shrink-0 flex-col gap-2 px-3 pt-3 pb-2">
					<div className="flex items-center gap-2">
						<Input
							aria-label="Search the list"
							className="h-8 min-w-0 flex-1"
							onChange={(event) => setTyped(event.target.value)}
							placeholder="Title, repository, person or label"
							type="search"
							value={typed}
						/>
						<Button
							aria-label="Refresh"
							className="text-muted-foreground"
							disabled={list.reading}
							onClick={list.refresh}
							iconOnly size="small"
							title="Refresh"
							variant="ghost"
						>
							<RefreshCwIcon className={cn(list.reading && "animate-spin")} />
						</Button>
					</div>
					<Tabs.Root onValueChange={(value) => {
						// SAFETY: the triggers below are the only values.
						setScope(value as Scope);
					}} value={scope}>
						<Tabs.List>
							<Tabs.Trigger className="px-2.5" value="open">
								Open
							</Tabs.Trigger>
							<Tabs.Trigger className="px-2.5" value="merged">
								Merged
							</Tabs.Trigger>
							<Tabs.Trigger className="px-2.5" value="closed">
								Closed
							</Tabs.Trigger>
						</Tabs.List>
					</Tabs.Root>
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
					{list.error !== undefined && (
						<div className="flex flex-col items-start gap-2 px-1 py-2">
							<ErrorLine text={list.error} />
							{list.value !== undefined && (
								<p className="text-xs text-muted-foreground">Showing the last ones read.</p>
							)}
						</div>
					)}
					{list.value === undefined ? (
						list.error === undefined && <Waiting />
					) : rows.length === 0 ? (
						<Empty.Root>
								<Empty.Description>
									{words.trim() === "" ? `No ${scope} pull requests.` : "Nothing matches."}
								</Empty.Description>
							
						</Empty.Root>
					) : (
						(Object.keys(GROUPS) as Group[]).map((group) => (
							<GroupRows
								group={group}
								key={group}
								onPick={(ref) => onPick({ ref, tab: picked?.tab ?? "summary" })}
								picked={picked?.ref}
								rows={rows.filter((row) => row.group === group)}
							/>
						))
					)}
					{list.value?.more === true && (
						<p className="px-3 pt-3 text-xs text-muted-foreground">The latest of each group.</p>
					)}
				</div>
			</div>
			{picked !== undefined && hub !== undefined && (
				<div className="flex min-h-0 min-w-0 flex-[2] flex-col">
					<PullView
						hub={hub}
						key={keyOf(picked.ref)}
						onBack={() => onPick(undefined)}
						onChanged={list.refresh}
						onTab={(tab) => onTab({ ref: picked.ref, tab })}
						pullRef={picked.ref}
						tab={picked.tab}
					/>
				</div>
			)}
		</div>
	);
}

const GROUPS = {
	asked: [EyeIcon, "Your review"],
	mine: [PenLineIcon, "Yours"],
} as const;

function GroupRows({
	group,
	rows,
	picked,
	onPick,
}: {
	readonly group: Group;
	readonly rows: readonly Listed[];
	readonly picked: PullRef | undefined;
	readonly onPick: (ref: PullRef) => void;
}) {
	if (rows.length === 0) return null;
	const [Icon, title] = GROUPS[group];
	return (
		<section aria-label={title} className="pt-3">
			<div className="flex items-center gap-2 px-3 pb-1 text-xs font-medium text-muted-foreground">
				<Icon aria-hidden className="size-3.5" />
				<h2 className="text-xs font-medium">{title}</h2>
				<span className="font-normal tabular-nums">{rows.length}</span>
				<span aria-hidden className="h-px flex-1 bg-border" />
			</div>
			<ul>
				{rows.map((row) => (
					<li className="border-b border-border/60 last:border-0" key={keyOf(row)}>
						<RowButton onPick={onPick} picked={picked !== undefined && keyOf(picked) === keyOf(row)} row={row} />
					</li>
				))}
			</ul>
		</section>
	);
}

/** What an open one waits on, the most pressing first. */
function Standing({ row }: { readonly row: Listed }) {
	if (row.state !== "open" && row.state !== "draft") return null;
	const [mark, words] =
		row.checks === "failing"
			? [<RunMark className="size-3" key="" state="fail" />, "Checks failing"]
			: row.mergeable === "conflicting"
				? [<TriangleAlertIcon className="text-destructive" key="" />, "Has conflicts"]
				: row.review === "changesRequested"
					? [<UserRoundXIcon className="text-warning" key="" />, "Changes requested"]
					: row.state === "draft"
						? [null, "Draft"]
						: row.checks === "running"
							? [<CircleDotIcon className="text-warning" key="" />, "Checks running"]
							: row.review === "reviewRequired"
								? [<UserRoundIcon key="" />, "Review required"]
								: row.review === "approved"
									? [<UserCheckIcon className="text-success" key="" />, "Approved"]
									: row.checks === "passing"
										? [<CircleCheckIcon className="text-success" key="" />, "Checks passing"]
										: [null, ""];
	return words === "" ? null : (
		<span className="flex min-w-0 items-center gap-1 [&_svg]:size-3 [&_svg]:shrink-0">
			{mark}
			<span className="truncate">{words}</span>
		</span>
	);
}

function RowButton({
	row,
	picked,
	onPick,
}: {
	readonly row: Listed;
	readonly picked: boolean;
	readonly onPick: (ref: PullRef) => void;
}) {
	return (
		<Item.Root
			asChild
			className={cn(
				"flex-nowrap items-start text-left focus-visible:-outline-offset-3",
				picked ? "bg-muted" : "hover:bg-muted/50",
			)}
		>
			<button
				aria-current={picked || undefined}
				data-pull-row={keyOf(row)}
				onClick={() => onPick({ repo: row.repo, number: row.number })}
				type="button"
			>
				<StateGlyph className="mt-0.5" state={row.state} />
				<span className="flex min-w-0 flex-1 flex-col gap-1">
					<span className="flex min-w-0 items-start gap-1.5">
						<span className="line-clamp-2 min-w-0 wrap-anywhere @xl/list:line-clamp-1">{row.title}</span>
						<span className="flex h-5 shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums">
							#{row.number}
							{row.private && <LockIcon aria-label="Private" className="size-3" role="img" />}
						</span>
						<DiffStat
							additions={row.additions}
							className="ml-auto hidden h-5 items-center text-[11px] @md/list:inline-flex"
							deletions={row.deletions}
						/>
					</span>
					<span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
						<span className="flex min-w-0 items-center gap-1">
							<Avatar actor={row.author} className="size-3.5" />
							<span className="truncate">{row.author.login}</span>
						</span>
						<span className="min-w-0 truncate">{row.repo}</span>
						<span className="hidden min-w-0 gap-1 @xl/list:flex">
							{row.labels.slice(0, 3).map((label) => (
								<LabelChip key={label.name} label={label} />
							))}
						</span>
						<span className="ml-auto flex min-w-0 items-center gap-2">
							<Standing row={row} />
							<When at={row.updatedAt} />
						</span>
					</span>
				</span>
			</button>
		</Item.Root>
	);
}

function Waiting() {
	return (
		<div aria-label="Reading the pull requests" className="flex flex-col gap-4 px-3 pt-4" role="status">
			{["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-1/2"].map((width, at) => (
				<div className="flex flex-col gap-2" key={at}>
					<Skeleton className={cn("h-4", width)} />
					<Skeleton className="h-3 w-1/3" />
				</div>
			))}
		</div>
	);
}
