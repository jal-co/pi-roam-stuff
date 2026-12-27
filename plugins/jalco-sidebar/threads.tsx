// The rail's groups: Pinned, then the sessions in play by repository, then what is put away at the bottom. All are read while folded too, for
// the counts on their headers; a list has no count of its own, so one with pages left shows how many it has read, and
// a +.
import {
	bool,
	type Context,
	MyMarks,
	nullable,
	type SelectionRow,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import {
	NotAvailable,
	type PagedHold,
	useAction,
	useHeld,
	useMessages,
	usePageSlot,
	useSelection,
} from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { markOf, TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { ActionError } from "./action-error.tsx";
import {
	PinnedSessions,
	ReturnedSessions,
	SnoozedSessions,
	UnfiledSessions,
	WorkingSessions,
} from "./contract.ts";
import { giveBack } from "./filing.ts";
import { filingOf, type Group, grouped, groupOf, nextWake, returnedAt, type Waiting } from "./grouping.ts";
import {
	Badge,
	Button,
	ChevronRightIcon,
	cn,
	FolderGit2Icon,
	MessagesSquareIcon,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	ErrorLine,
} from "./kit/kit.js";
import { type Far, FarRow, useFarSessions } from "./machines.tsx";
import { messages } from "./messages.ts";
import { NewChat, NewRepoChat, useMayStart } from "./new-chat.tsx";
import { AddProject, RemoveProject, useProjects } from "./projects.tsx";
import { byRepoName, bySession, waits } from "./order.ts";
import { sidebarPlugin } from "./plugin.ts";
import { type RepoName, useRepos } from "./repos.tsx";
import { DetailsDialog } from "./session-card.tsx";
import { type Machines, SessionRow, useMachineNames } from "./session-row.tsx";
import { type Reported, useReported, useShownElsewhere } from "./shown-elsewhere.ts";
import { stateOf } from "./state.tsx";
import { useNow } from "./use-now.ts";
import { useWaiting } from "./use-waiting.ts";
import { threadsWeb } from "./web-plugin.ts";

type Row = SelectionRow<WorkspaceId>;
/** A session of this Pi, or one of the owner's on another machine. */
type Entry = Row | Far;
type List<Of = Row> = PagedHold<Of>;
type More = (ctx: Context) => Promise<unknown>;

/** The lists' screen: the rail's own, so moving about in the app opens no new list. */
export const SCREEN = { screen: sidebarPlugin.id("rail") };
const NO_READ = [] as const;

/** The person's folds, kept on this device; `null`: as the group starts. */
const Folds = threadsWeb.pageSlot<boolean | null>("fold", {
	initial: null,
	stored: { version: 1, schema: nullable(bool()) },
});

const rowsOf = <Of,>(list: List<Of>): readonly Of[] => (list.kind === "ready" ? list.rows : []);

/** Loads the next page of each of `lists` that has one; `undefined`: none has. */
function moreOf(...lists: readonly List<unknown>[]): More | undefined {
	const left = lists.flatMap((list) => (list.kind === "ready" && list.moreAfter ? [list.more] : []));
	return left.length === 0 ? undefined : (ctx) => Promise.all(left.map((more) => more(ctx)));
}

/** `children`: what other plugins put in the rail, Command's search for past chats among them, below the stashed sessions. */
export function Threads({ model, children }: { readonly model: RailModel; readonly children?: ReactNode }) {
	const { t } = useWords();
	const { root } = model;
	const machines = useMachineNames(root);
	const options = { workspace: root, ...SCREEN };
	const unfiled = useSelection(UnfiledSessions, options);
	const returned = useSelection(ReturnedSessions, options);
	const pinned = useSelection(PinnedSessions, options);
	const working = useSelection(WorkingSessions, options);
	const snoozed = useSelection(SnoozedSessions, options);
	const waiting = useWaiting();
	const far = useFarSessions();
	const lists = [unfiled, returned, pinned, working, snoozed];
	const elsewhere = useShownElsewhere();
	const reported = useReported();
	const mayStart = useMayStart(model);
	const projects = useProjects(root);
	const [justAdded, setJustAdded] = useState<string>();
	const route = useRoute();
	const waited = useRef<ReadonlySet<string>>(new Set());
	const rows = lists.flatMap(rowsOf).filter(({ row }) => !elsewhere.includes(row));
	const now = useNow(nextWake(rowsOf(snoozed), Date.now()));
	useReturns(rowsOf(snoozed), waiting, now);
	const groups = grouped(rows, waiting, now);
	if (unfiled.kind === "unavailable") return <NotAvailable />;
	const failed = lists.find((list) => list.kind === "failed");
	const shared = { model, now, waiting, reported, machines };
	const groupShared = { ...shared, mayStart, known: unfiled.kind === "ready" };
	const inPlay = [...groups.inbox, ...groups.working];
	const [repoOf, watching] = useRepos(inPlay);
	const waitingNow = new Set<string>([
		...inPlay.filter((row) => waiting.has(row.row) || reported.has(row.row) || UP.has(markOf(row))).map(({ row }) => row),
		...far.filter(({ far, on }) => on.online && UP.has(far.state)).map(({ far }) => far.session),
	]);
	const up = waits(waitingNow, waited.current, route.kind === "target" ? route.path.at(-1) : undefined);
	useEffect(() => {
		waited.current = up;
	});
	const placed = (entry: Entry) => ({ id: idOf(entry), waits: up.has(idOf(entry)) });
	const entries = [...inPlay, ...far].sort((a, b) => bySession(placed(a), placed(b)));
	const { repos, loose } = byRepo(projects, entries, (each) => (isFar(each) ? (each.far.repo ?? undefined) : repoOf(each)));
	const moreThreads = moreOf(unfiled, returned, working);
	return (
		<>
			{watching}
			<DetailsDialog
				machines={machines}
				stateIn={(session) => {
					const row = rows.find((each) => each.row === session);
					return row && stateOf(row, waiting.has(session), reported.get(session));
				}}
			/>
			<ErrorLine text={failed?.kind === "failed" ? failed.error : undefined} />
			<div data-coding-pinned={root}>
				{groups.pinned.length === 0 ? null : (
					<Fold count={groups.pinned.length} group="pinned" more={moreOf(pinned)} root={root}>
						<Rows {...shared} rows={groups.pinned} />
					</Fold>
				)}
			</div>
			<div className="flex flex-1 flex-col" data-coding-places={root}>
				<section aria-label={t("threads")}>
					<SidebarGroup>
						<SidebarGroupLabel>{t("repositories")}</SidebarGroupLabel>
						<AddProject onAdded={setJustAdded} root={root} />
						<SidebarGroupContent>
							<SidebarMenu className="gap-1">
								{repos.map(({ repo, added, sessions }) => (
									<RepoGroup
										{...groupShared}
										added={added}
										key={repo.key}
										repo={repo}
										sessions={sessions}
										show={repo.key === justAdded}
									/>
								))}
								<RepoGroup {...groupShared} repo={undefined} sessions={loose} />
							</SidebarMenu>
						</SidebarGroupContent>
					</SidebarGroup>
					{moreThreads === undefined ? null : <MoreButton more={moreThreads} />}
				</section>
				<div className="mt-auto">
					{groups.snoozed.length === 0 ? null : (
						<Fold count={groups.snoozed.length} group="snoozed" more={moreOf(snoozed)} root={root}>
							<Rows {...shared} rows={groups.snoozed} />
						</Fold>
					)}
					{children}
				</div>
			</div>
		</>
	);
}

const isFar = (entry: Entry): entry is Far => "far" in entry;
const idOf = (entry: Entry): string => (isFar(entry) ? entry.far.session : entry.row);
/** What waits for the person: a failure, an answer they haven't seen, a question. A run under way moves nothing. */
const UP: ReadonlySet<string> = new Set(["failed", "unread", "done", "needs-you"]);

type RepoRows = { readonly repo: RepoName; readonly added: boolean; readonly sessions: readonly Entry[] };

/** `sessions`, in their order, by repository, and the added ones without any; `loose`: in none that is known. */
function byRepo(projects: readonly RepoName[], sessions: readonly Entry[], repoOf: (entry: Entry) => RepoName | undefined) {
	const repos = new Map<string, RepoRows & { readonly sessions: Entry[] }>(
		projects.map((repo) => [repo.key, { repo, added: true, sessions: [] }]),
	);
	const loose: Entry[] = [];
	for (const row of sessions) {
		const repo = repoOf(row);
		const group = repo && repos.get(repo.key);
		if (repo === undefined) loose.push(row);
		else if (group === undefined) repos.set(repo.key, { repo, added: false, sessions: [row] });
		else group.sessions.push(row);
	}
	const named: readonly RepoRows[] = [...repos.values()].sort((a, b) => byRepoName(a.repo, b.repo));
	return { repos: named, loose };
}

/** A repository's sessions under its fold, or those in none (`repo` undefined). Folded, those that need the person still show. */
function RepoGroup({
	repo,
	sessions,
	mayStart,
	known,
	added = false,
	show = false,
	...shared
}: RowsProps & {
	readonly repo: RepoName | undefined;
	readonly sessions: readonly Entry[];
	readonly mayStart: boolean;
	/** Whether it may say it has none: the sessions are read. */
	readonly known: boolean;
	/** Whether the person added it. */
	readonly added?: boolean;
	/** Whether to bring it into view: it was just added. */
	readonly show?: boolean;
}) {
	const { t } = useWords();
	const { model, waiting } = shared;
	const key = repo?.key ?? "";
	const [chosen, setChosen] = usePageSlot(Folds, `${model.root} repo ${key}`);
	const open = chosen ?? true;
	const shown = open ? sessions : sessions.filter((each) =>
				isFar(each)
					? each.on.online && (each.far.state === "needs-you" || each.far.state === "failed")
					: waiting.has(each.row) || each.attention === "failed",
			);
	const item = useRef<HTMLLIElement>(null);
	useEffect(() => {
		if (show) item.current?.scrollIntoView({ block: "nearest" });
	}, [show]);
	const here = sessions.filter((each): each is Row => !isFar(each));
	return (
		<SidebarMenuItem data-threads-group="repo" data-threads-repo={key} ref={item}>
			<SidebarMenuButton aria-expanded={open} onClick={() => setChosen(!open)} title={repo?.key.replace(/^[^/]*:/, "")}>
				{repo === undefined ? <MessagesSquareIcon /> : <FolderGit2Icon />}
				<span className="flex-1 truncate">{repo?.name ?? t("noProject")}</span>
				{open || sessions.length === 0 ? null : <Count>{sessions.length}</Count>}
				<ChevronRightIcon
					className={cn(
						"text-muted-foreground transition-[rotate,opacity]",
						open && "rotate-90 pointer-fine:opacity-0 pointer-fine:group-hover/menu-item:opacity-100",
					)}
				/>
			</SidebarMenuButton>
			{!mayStart ? null : repo === undefined ? (
				<NewChat root={model.root} />
			) : here.length === 0 && !added ? null : (
				<NewRepoChat added={added} repo={repo} root={model.root} sessions={here} />
			)}
			{shown.length === 0 ? null : (
				<SidebarMenuSub className="mr-0 gap-0 pr-0">
					<Rows {...shared} nested rows={shown} />
				</SidebarMenuSub>
			)}
			{open && known && sessions.length === 0 ? (
				<div className="flex items-center justify-between pl-6">
					<Note text={t("chatsEmpty")} />
					{repo === undefined || !added ? null : <RemoveProject repo={repo} root={model.root} />}
				</div>
			) : null}
		</SidebarMenuItem>
	);
}

const useWords = () => useMessages(messages);

/** Stores each snooze that is over as a return, once: the group already shows it, and a refused write isn't repeated. */
function useReturns(rows: readonly Row[], waiting: Waiting, now: number): void {
	const hold = useHeld(MyMarks, {}, NO_READ);
	const marks = hold.kind === "ready" ? hold.held : undefined;
	const { overlap } = useAction(marks);
	const asked = useRef(new Set<string>());
	useEffect(() => {
		if (marks === undefined) return;
		for (const row of rows) {
			const at = returnedAt(row, waiting.get(row.row), now);
			const key = `${row.row} ${filingOf(row).until}`;
			if (at === undefined || asked.current.has(key)) continue;
			asked.current.add(key);
			void overlap((ctx) => giveBack((args, each) => marks.plain.set(args, each), row.row, at, ctx));
		}
	}, [marks, overlap, rows, waiting, now]);
}

/** The groups under a fold of their own; a session in play is under its repository. */
type Folded = Exclude<Group, "inbox" | "working">;

const STARTS_OPEN: ReadonlySet<Folded> = new Set(["pinned"]);

/** A group under its fold: its name, how many it shows, and More below its rows. */
function Fold({
	root,
	group,
	count,
	more,
	children,
}: {
	readonly root: WorkspaceId;
	readonly group: Folded;
	readonly count?: number;
	readonly more?: More | undefined;
	readonly children: ReactNode;
}) {
	const { t } = useWords();
	const label = useId();
	const [chosen, setChosen] = usePageSlot(Folds, `${root} ${group}`);
	const open = chosen ?? STARTS_OPEN.has(group);
	return (
		<SidebarGroup aria-labelledby={label} className="py-0.5" data-threads-group={group} role="group">
			<SidebarGroupLabel asChild>
				<button
					aria-expanded={open}
					className="w-full hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
					onClick={() => setChosen(!open)}
					type="button"
				>
					<span id={label}>{t(group)}</span>
					{count === undefined || count === 0 ? null : (
						<Count className="mr-1 ml-auto">{more === undefined ? count : `${count}+`}</Count>
					)}
					<ChevronRightIcon
						className={cn("transition-transform", open && "rotate-90", (count === undefined || count === 0) && "ml-auto")}
					/>
				</button>
			</SidebarGroupLabel>
			{open ? <SidebarGroupContent>{children}</SidebarGroupContent> : null}
			{open && more !== undefined ? <MoreButton more={more} /> : null}
		</SidebarGroup>
	);
}

/** How many a fold holds. */
function Count({ className, children }: { readonly className?: string; readonly children: ReactNode }) {
	return (
		<Badge className={cn("h-4.5 min-w-4.5 px-1.5 text-[11px] text-muted-foreground tabular-nums", className)} variant="secondary">
			{children}
		</Badge>
	);
}

function MoreButton({ more }: { readonly more: More }) {
	const { t } = useWords();
	const action = useAction();
	return (
		<>
			<Button className="text-muted-foreground" onClick={() => void action.run(more)} size="sm" variant="ghost">
				{t("more")}
			</Button>
			<ActionError action={action} />
		</>
	);
}

function Note({ text }: { readonly text: string }) {
	return <p className="px-2 py-1 text-xs text-muted-foreground">{text}</p>;
}

type RowsProps = {
	readonly model: RailModel;
	readonly now: number;
	readonly waiting: Waiting;
	readonly reported: ReadonlyMap<string, Reported>;
	readonly machines: Machines;
};

function Rows({
	rows,
	now,
	waiting,
	reported,
	nested = false,
	...shared
}: RowsProps & {
	readonly rows: readonly Entry[];
	/** In their repository's own list (`SidebarMenuSub`), else a list of their own. */
	readonly nested?: boolean;
}) {
	const drawn = rows.map((row) => {
		if (isFar(row)) return <FarRow {...row} key={`${row.on.machine.name} ${row.far.session}`} nested={nested} />;
		const asked = waiting.get(row.row);
		return (
			<SessionRow
				{...shared}
				group={groupOf(row, asked, now)}
				key={row.row}
				nested={nested}
				row={row}
				state={stateOf(row, asked !== undefined, reported.get(row.row))}
			/>
		);
	});
	return nested ? drawn : <SidebarMenu>{drawn}</SidebarMenu>;
}
