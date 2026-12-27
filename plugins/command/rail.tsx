// The sidebar: Command's group at the top, its board and its coordinator; each session led by where it stands.
import type { SelectionRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { useHeld, useLinks, useSelection, useThings } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { WorkingMark } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef, useState } from "react";
import { useRequests } from "./answer.tsx";
import { AllSessions, type Board, type BoardId, BoardKind, SCREEN } from "./contract.ts";
import { Endings } from "./endings.tsx";
import { Badge, cn, LayoutListIcon, MessageSquareIcon, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "./kit/kit.js";
import { commandPlugin } from "./plugin.ts";
import styles from "./rail.module.css";
import { useSaysReported, useShowsElsewhere, useShowsInbox } from "./shown-elsewhere.ts";
import { type State, stateOf } from "./state.ts";

/** Command's two: the board (what waits on you, your issues) and the coordinator (the chat that runs it). */
function CommandRows({ root, model }: { readonly root: WorkspaceId; readonly model: RailModel }) {
	const links = useLinks();
	const boards = useThings(root, { kind: BoardKind });
	const board = boards.kind === "ready" ? boards.rows[0]?.thing : undefined;
	const waiting = (useRequests(false).rows ?? []).map((row) => row.conversation?.session as string | undefined);
	useShowsInbox(board !== undefined);
	// Selection is told by the row's kind and ids alone (the rail's `isSelected`).
	const shown = model.state.useSelected({ kind: "thing", workspace: root, thing: board ?? "" } as RailRow);
	if (board === undefined) return null;
	return (
		<div data-ui="kit">
			<Dots root={root} thing={board as BoardId} />
			<SidebarMenu className="font-sans">
				<SidebarMenuItem>
					<SidebarMenuButton asChild isActive={shown}>
						<a
							aria-current={shown ? "page" : undefined}
							href={links.href({ kind: "thing", workspace: root, thing: board }, { kind: "app", app: CodingApp })}
						>
							<LayoutListIcon />
							<span className="flex-1">Board</span>
							{waiting.length > 0 && (
								<Badge className="h-4 min-w-4 px-1 tabular-nums" role="img" aria-label={`${waiting.length} waiting on you`}>
									{waiting.length}
								</Badge>
							)}
						</a>
					</SidebarMenuButton>
				</SidebarMenuItem>
				<Coordinator root={root} thing={board as BoardId} model={model} waiting={waiting} />
			</SidebarMenu>
		</div>
	);
}

function Coordinator({
	root,
	thing,
	model,
	waiting,
}: {
	readonly root: WorkspaceId;
	readonly thing: BoardId;
	readonly model: RailModel;
	readonly waiting: readonly (string | undefined)[];
}) {
	const links = useLinks();
	const { board, sessions } = useBoard(root, thing);
	const row = sessions?.find((each) => each.row === board?.coordinator);
	useShowsElsewhere(row?.row);
	const shown = model.state.useSelected({ kind: "workspace", workspace: row?.row ?? "" } as RailRow);
	if (row === undefined) return null;
	const state = stateOf(row, undefined);
	return (
		<SidebarMenuItem>
			<SidebarMenuButton asChild isActive={shown}>
				<a
					aria-current={shown ? "page" : undefined}
					href={links.href({ kind: "workspace", workspace: row.row }, { kind: "app", app: CodingApp })}
				>
					<MessageSquareIcon />
					<span className="flex-1 truncate">Coordinator</span>
					<span className="text-xs text-muted-foreground tabular-nums">
						{waiting.includes(row.row) ? (
							<Dot className="bg-(--semantic-color-text-warning)" says="Needs you" />
						) : state === "working" ? (
							<span aria-label="Working" className="flex" role="img" title="Working"><WorkingMark working /></span>
						) : state === "failed" ? (
							<Dot className="bg-(--semantic-color-text-negative)" says="Failed" />
						) : state === "unread" ? (
							<Dot className="bg-(--semantic-color-text-information)" says="New" />
						) : (
							<TimeAgo at={row.touchedAt} className="font-mono text-[11px]" />
						)}
					</span>
				</a>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}

function Dot({ says, className }: { readonly says: string; readonly className: string }) {
	return (
		<span aria-label={says} className="grid size-4 place-items-center" role="img" title={says}>
			<span className={cn("size-2 rounded-full", className)} />
		</span>
	);
}

/**
 * The board and the sessions, as last known while either is read again: the rail stays through every page, and a row
 * gone for a frame would move all below it.
 */
function useBoard(root: WorkspaceId, thing: BoardId) {
	const hold = useHeld(BoardKind.contract, { workspace: root, thing }, ["board"]);
	const list = useSelection(AllSessions, { workspace: root, ...SCREEN });
	return {
		board: useLast<Board>(hold.kind === "ready" ? hold.held.data.board : undefined, hold.kind === "loading"),
		sessions: useLast<readonly SelectionRow<WorkspaceId>[]>(list.kind === "ready" ? list.rows : undefined, list.kind === "loading"),
	};
}

/** `value`, or the one before it while `loading`. */
function useLast<T>(value: T | undefined, loading: boolean): T | undefined {
	const last = useRef(value);
	useEffect(() => {
		if (!loading) last.current = value;
	}, [value, loading]);
	return loading ? last.current : value;
}

/** Each state's dot; an idle session keeps the ring. */
const DOTS: Record<Exclude<State, "idle">, string> = {
	failed: "var(--semantic-color-text-negative)",
	stuck: "var(--semantic-color-text-negative)",
	working: "var(--semantic-color-text-warning)",
	done: "var(--semantic-color-text-positive)",
	unread: "var(--semantic-color-text-information)",
};

/** Publishes every session's dot as a stylesheet keyed by its row's id: the rows are the coding app's, untouched. And
 * which are ready or stuck, which jalco-sidebar marks and puts first. */
function Dots({ root, thing }: { readonly root: WorkspaceId; readonly thing: BoardId }) {
	const { board, sessions } = useBoard(root, thing);
	const tasks = board?.tasks ?? [];
	const rows = (sessions ?? []).map((row) => ({ row: row.row, state: stateOf(row, tasks.find((task) => task.session === row.row)) }));
	const saying = (said: State) => rows.filter(({ state }) => state === said).map(({ row }) => row);
	useSaysReported(saying("done"), saying("stuck"));
	const css = rows
		.map(({ row, state }) => {
			if (state === "idle") return "";
			const live = state === "working" ? ` --command-live: ${styles["command-live"] ?? "none"} 1.6s ease-in-out infinite;` : "";
			return `[data-coding-rail] [data-coding-row="${CSS.escape(row)}"] { --command-dot: ${DOTS[state]}; --command-ring: none;${live} }`;
		})
		.join("\n");
	const [sheet] = useState(() => new CSSStyleSheet());
	useEffect(() => {
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
		return () => {
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
		};
	}, [sheet]);
	useEffect(() => sheet.replaceSync(css), [sheet, css]);
	return null;
}

export const COMMAND_SECTION: CodingRailSection = {
	slot: "body",
	part: commandPlugin.id("rail"),
	// Before the pins (10).
	order: 5,
	component: CommandRows,
};

/** The search for past chats, below the list. */
function EndingRows({ root }: { readonly root: WorkspaceId }) {
	const boards = useThings(root, { kind: BoardKind });
	const board = boards.kind === "ready" ? boards.rows[0]?.thing : undefined;
	return board === undefined ? null : <Endings root={root} thing={board as BoardId} />;
}

export const ENDINGS_SECTION: CodingRailSection = { slot: "body", part: commandPlugin.id("endings"), order: 60, component: EndingRows };

/** The board's own row, which the tree adds while the board shows: marked, and hidden (app.module.css). */
export const BOARD_ROW: CodingRailRow = {
	kind: BoardKind.name,
	icon: () => <span className={styles.treeRow} />,
};
