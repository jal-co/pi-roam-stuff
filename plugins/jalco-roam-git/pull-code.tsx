// The Code tab: each changed file with its diff, the threads on its lines, and new comments, which wait for a review.

import { usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Diff, type Lines } from "./diff.tsx";
import { cn } from "./cn.ts";
import { ChevronRightIcon, Columns2Icon, FileDiffIcon, Rows3Icon, Trash2Icon } from "./drawn/icons.js";
import { Button, Card, Checkbox, Collapsible, ErrorLine, Loading, Menu } from "./primitives.web.ts";
import { readPatch, type Side } from "./patch.ts";
import { DiffStat, Facts } from "./people.tsx";
import { type PullShown, ThreadCard, Words } from "./pull-talk.tsx";
import type { LineNote, PullFile } from "./pulls.ts";
import { FilesSlot, type Hub, keyOf, NotesSlot, SplitSlot, useFresh, ViewedSlot } from "./pulls-data.ts";

/** A diff longer than this starts folded, as GitHub's does. */
const LARGE = 60_000;
/** The width two columns of code need. */
const SPLITS = 576;
const DAY = 86_400_000;
/** How many ticks are kept: the oldest are of pull requests long merged. */
const TICKS = 3_000;

export function CodeTab({ pull, doing, hub }: PullShown & { readonly hub: Hub }) {
	const ref = useMemo(() => ({ repo: pull.repo, number: pull.number }), [pull.repo, pull.number]);
	const part = `${keyOf(pull)}@${pull.sha}`;
	const [pages, setPages] = useState(1);
	// One commit's files never change: read once, and again only for more of them.
	const files = useFresh(
		FilesSlot,
		`${part}:${pages}`,
		hub,
		async (hub, ctx) => {
			const found = await Promise.all(
				Array.from({ length: pages }, (_, at) => hub.files({ ref, page: at + 1 }, ctx)),
			);
			return { files: found.flatMap((each) => each.files), more: found.at(-1)?.more === true, page: pages };
		},
		DAY,
	);
	const [split, setSplit] = usePageSlot(SplitSlot);
	const root = useRef<HTMLDivElement>(null);
	const [wide, setWide] = useState(false);
	const read = files.value !== undefined;
	useLayoutEffect(() => {
		const at = root.current;
		if (!read || at === null) return;
		const watch = new ResizeObserver(() => setWide(at.clientWidth >= SPLITS));
		setWide(at.clientWidth >= SPLITS);
		watch.observe(at);
		return () => watch.disconnect();
	}, [read]);
	const [viewed, setViewed] = usePageSlot(ViewedSlot);
	const shown = files.value;
	if (shown === undefined)
		return files.error === undefined ? (
			<div className="p-4">
				<Loading>Reading the changes</Loading>
			</div>
		) : (
			<div className="flex flex-col items-start gap-2 p-4">
				<ErrorLine text={files.error} />
				<Button onClick={files.refresh} size="small" variant="outline">
					Try again
				</Button>
			</div>
		);
	const ticked = shown.files.filter((file) => viewed.includes(`${part}:${file.path}`)).length;
	return (
		<div className="pb-16" ref={root}>
			<div className="sticky top-0 z-20 flex h-10 items-center gap-2 border-b border-border bg-background px-4 text-xs text-muted-foreground">
				<Facts>
					<Menu.Root>
						<Menu.Trigger asChild>
							<Button className="-ml-2" size="tiny" variant="ghost">
								<FileDiffIcon />
								{pull.files} {pull.files === 1 ? "file" : "files"}
							</Button>
						</Menu.Trigger>
						<Menu.Content data-ui="roam-git" align="start" className="max-h-80 w-auto max-w-[min(32rem,calc(100vw-2rem))]">
							{shown.files.map((file) => (
								<Menu.Item
									key={file.path}
									onSelect={() =>
										setTimeout(() =>
											document.getElementById(anchorOf(file.path))?.scrollIntoView({ block: "start" }),
										)
									}
								>
									<span className="min-w-0 truncate font-mono text-xs" dir="rtl">
										<bdi>{file.path}</bdi>
									</span>
									<DiffStat
										additions={file.additions}
										className="ml-auto inline-flex items-baseline text-xs"
										deletions={file.deletions}
									/>
								</Menu.Item>
							))}
						</Menu.Content>
					</Menu.Root>
					<DiffStat additions={pull.additions} deletions={pull.deletions} />
					{ticked > 0 && <span className="tabular-nums">{ticked} viewed</span>}
				</Facts>
				{wide && (
					<Button
						aria-label={split ? "One column" : "Side by side"}
						className="ml-auto"
						onClick={() => setSplit(!split)}
						iconOnly size="small"
						title={split ? "One column" : "Side by side"}
						variant="ghost"
					>
						{split ? <Rows3Icon /> : <Columns2Icon />}
					</Button>
				)}
			</div>
			{files.error !== undefined && (
				<div className="px-4 pt-3">
					<ErrorLine text={files.error} />
				</div>
			)}
			{shown.files.map((file) => {
				const key = `${part}:${file.path}`;
				return (
					<FileDiff
						doing={doing}
						file={file}
						key={key}
						onViewed={(on) =>
							setViewed((before) =>
								on ? [...before, key].slice(-TICKS) : before.filter((each) => each !== key),
							)
						}
						pull={pull}
						split={split && wide}
						viewed={viewed.includes(key)}
					/>
				);
			})}
			{shown.more && (
				<div className="p-4">
					<Button disabled={files.reading} onClick={() => setPages(pages + 1)} size="small" variant="outline">
						Show more files
					</Button>
				</div>
			)}
		</div>
	);
}

const anchorOf = (path: string) => `roam-git-file:${path}`;

function FileDiff({
	file,
	pull,
	doing,
	split,
	viewed,
	onViewed,
}: PullShown & {
	readonly file: PullFile;
	readonly split: boolean;
	readonly viewed: boolean;
	readonly onViewed: (on: boolean) => void;
}) {
	const patch = useMemo(() => readPatch(file.patch), [file.patch]);
	const [open, setOpen] = useState(!viewed && file.patch.length < LARGE);
	const [picked, setPicked] = useState<Lines>();
	const [notes, setNotes] = usePageSlot(NotesSlot, keyOf(pull));
	const threads = useMemo(
		() => pull.threads.filter((thread) => thread.path === file.path && thread.remarks.length > 0),
		[pull.threads, file.path],
	);
	/** The lines this diff shows, for the threads which are on none of them. */
	const drawn = useMemo(
		() => new Set(patch.rows.flatMap((row) => (row.kind === "line" ? [`old:${row.old}`, `new:${row.new}`] : []))),
		[patch],
	);
	const placed = (thread: (typeof threads)[number]) =>
		!thread.outdated && thread.line !== null && drawn.has(`${thread.side}:${thread.line}`);
	const loose = threads.filter((thread) => !placed(thread));
	const under = useCallback(
		(side: Side, line: number) => {
			const here = threads.filter((thread) => !thread.outdated && thread.side === side && thread.line === line);
			const waiting = notes.filter((note) => note.path === file.path && note.side === side && note.line === line);
			const writing = picked?.side === side && picked.to === line;
			if (here.length === 0 && waiting.length === 0 && !writing) return null;
			return (
				<div className="flex flex-col gap-2 font-sans">
					{here.map((thread) => (
						<ThreadCard doing={doing} inCode key={thread.id} pull={pull} thread={thread} />
					))}
					{waiting.map((note, at) => (
						<Waiting key={at} note={note} onDrop={() => setNotes((all) => all.filter((each) => each !== note))} />
					))}
					{writing && (
						<Card.Root className="bg-background" size="small" variant="outline">
							<Words
								busy={false}
								label={
									picked.from === picked.to
										? `Comment on line ${line}`
										: `Comment on lines ${picked.from} to ${line}`
								}
								onCancel={() => setPicked(undefined)}
								onSend={(body) => {
									setNotes((all) => [
										...all,
										{
											path: file.path,
											side,
											line,
											...(picked.from === line ? {} : { from: picked.from }),
											body,
										},
									]);
									setPicked(undefined);
									return true;
								}}
								part={`${keyOf(pull)}:line`}
								send="Add to review"
							/>
						</Card.Root>
					)}
				</div>
			);
		},
		[threads, notes, picked, pull, doing, file.path, setNotes],
	);
	const canNote = pull.state === "open" || pull.state === "draft";
	return (
		<Collapsible.Root asChild onOpenChange={setOpen} open={open}>
			<section aria-label={file.path} className="scroll-mt-10 border-b border-border" id={anchorOf(file.path)}>
				<div
					className={cn(
						"sticky top-10 z-10 flex min-h-9 items-center gap-2 bg-background pr-4 text-xs",
						open && "border-b border-border",
					)}
				>
					<Collapsible.Trigger className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-4 text-left">
						<ChevronRightIcon
							aria-hidden
							className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
						/>
						<span className="min-w-0 truncate font-mono" dir="rtl" title={file.path}>
							<bdi>{file.path}</bdi>
						</span>
						{file.change !== "modified" && (
							<span className="shrink-0 text-muted-foreground capitalize">{file.change}</span>
						)}
						{threads.some((thread) => !thread.resolved) && (
							<span
								aria-label="Has open threads"
								className="size-1.5 shrink-0 rounded-full bg-warning"
								role="img"
							/>
						)}
					</Collapsible.Trigger>
					<DiffStat additions={file.additions} deletions={file.deletions} />
					<label className="flex items-center gap-1.5 py-2 text-muted-foreground">
						<Checkbox
							checked={viewed}
							onCheckedChange={(on: boolean | "indeterminate") => {
								onViewed(on === true);
								setOpen(on !== true);
							}}
						/>
						Viewed
					</label>
				</div>
				<Collapsible.Content>
					{file.previous !== undefined && (
						<p className="px-4 py-2 text-xs text-muted-foreground">
							Was <span className="font-mono wrap-anywhere">{file.previous}</span>
						</p>
					)}
					{loose.length > 0 && (
						<div className="flex flex-col gap-2 p-3">
							{loose.map((thread) => (
								<ThreadCard doing={doing} key={thread.id} pull={pull} thread={thread} />
							))}
						</div>
					)}
					{patch.rows.length === 0 ? (
						<p className="px-4 py-3 text-xs text-muted-foreground">
							{file.additions + file.deletions > 0 ? "Too large to show here. " : "No lines to show. "}
							{pull.url !== null && (
								<a className="underline" href={`${pull.url}/files`} rel="noopener noreferrer" target="_blank">
									See it on GitHub
								</a>
							)}
						</p>
					) : (
						<Diff
							onPick={canNote ? setPicked : undefined}
							patch={patch}
							path={file.path}
							picked={picked}
							split={split}
							under={under}
						/>
					)}
				</Collapsible.Content>
			</section>
		</Collapsible.Root>
	);
}

/** A comment which goes out with the review. */
function Waiting({ note, onDrop }: { readonly note: LineNote; readonly onDrop: () => void }) {
	return (
		<div className="flex items-start gap-2 rounded-lg border border-dashed border-border bg-background px-3 py-2 text-sm">
			<div className="min-w-0 flex-1">
				<p className="text-xs text-muted-foreground">Goes out with your review</p>
				<p className="whitespace-pre-wrap wrap-anywhere">{note.body}</p>
			</div>
			<Button
				aria-label="Discard this comment"
				className="text-muted-foreground"
				onClick={onDrop}
				iconOnly size="small"
				variant="ghost"
			>
				<Trash2Icon />
			</Button>
		</div>
	);
}
