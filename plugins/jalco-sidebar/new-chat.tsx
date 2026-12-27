// The + of the list's groups. With no project it opens the coding app's start screen. That screen can't be told a
// folder, so in a repository the chat is made at once, in the repository's main checkout, named by its first message.
// A repository the person added (`projects.tsx`) says its checkout itself, others the machine of one of their chats.
// One still unused is opened again instead of making another.
import { type SelectionRow, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type SessionSummary, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	useAction,
	useHost,
	useLinks,
	useMessages,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import type { RailModel } from "@earendil-works/pi-roam/v1/web/coding";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { ActionError } from "./action-error.tsx";
import { type Checkout, Projects, SessionRepos, SETTLED } from "./contract.ts";
import { cn, PlusIcon, SidebarMenuAction, Spinner } from "./kit/kit.js";
import { messages } from "./messages.ts";
import type { RepoName } from "./repos.tsx";
import styles from "./threads.module.css";
import { Tip } from "./tip.tsx";

type Row = SelectionRow<WorkspaceId>;

const NO_READ = [] as const;

/** Whether the person may make sessions at the rail's root. */
export function useMayStart({ root, source }: RailModel): boolean {
	const answer = source.useFacts(root);
	return answer.kind === "ready" && answer.value.makes.includes(SessionWorkspace.name);
}

/** Starts a chat in no repository. */
export function NewChat({ root }: { readonly root: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	return (
		<Plus
			label={t("newChatNoProject")}
			// The start screen has no public link: `~new/<place>` is the coding app's own address for it.
			onPress={() => links.open({ kind: "workspace", workspace: root }, { kind: "piece", piece: ["~new", root] })}
		/>
	);
}

/** Starts a chat in `repo`: `added` by the person, or with `sessions` in it. */
export function NewRepoChat({
	root,
	repo,
	added,
	sessions,
}: {
	readonly root: WorkspaceId;
	readonly repo: RepoName;
	readonly added: boolean;
	readonly sessions: readonly Row[];
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const host = useHost();
	const place = useWorkspace(root, NO_READ);
	const make = place.kind === "ready" ? place.held.can.make : undefined;
	const model = useStartModel(root);
	const action = useAction();
	const name = t("newChat");
	const open = (session: WorkspaceId) => links.open({ kind: "workspace", workspace: session });
	const start = () => {
		const unused = sessions.find((row) => row.name === name && neverAnswered(row));
		if (unused !== undefined) return open(unused.row);
		if (make === undefined || action.pending) return;
		void action.run((context) =>
			host.root(async (ctx) => {
				const { key } = repo;
				let checkout: Checkout | null = added
					? await (await ctx.get(Projects, { workspace: root })).checkout({ key }, ctx)
					: null;
				for (const { row } of sessions) {
					if (checkout !== null) break;
					checkout = await (await ctx.get(SessionRepos, { session: sessionOf(row) })).checkout({ key }, ctx);
				}
				if (checkout === null) throw new Error(t("noCheckout", repo.name));
				const { workspace } = await make.makeWorkspace(
					{
						kind: SessionWorkspace.name,
						name,
						input: { model, location: { kind: "folder", location: checkout }, nameFromFirstMessage: true },
					},
					ctx,
				);
				try {
					// Its worker says where it is only at its first message: told now, it is listed under its repository at once.
					const repos = await ctx.get(SessionRepos, { session: sessionOf(workspace) });
					await repos.visited({ machine: checkout.machine, visits: [{ folder: checkout.folder, weight: SETTLED }] }, ctx);
				} finally {
					open(workspace);
				}
			}, context),
		);
	};
	return (
		<>
			<Plus busy={action.pending} label={t("newChatIn", repo.name)} onPress={start} />
			<ActionError action={action} />
		</>
	);
}

/** A session says nothing of itself before its first message. */
const neverAnswered = (row: Row) =>
	row.attention === "none" && ((row.summary as SessionSummary | undefined)?.answeredAt ?? 0) === 0;

/** The model the start screen would pick: the session defaults', else the first one offered. */
function useStartModel(root: WorkspaceId) {
	const nearest = useNearestDefaults(root);
	const offered = useSessionModels(root, "new");
	const chosen = nearest.kind === "ready" ? nearest.defaults?.model : undefined;
	return chosen ?? (offered.kind === "ready" ? (firstOffered(offered.rows) ?? undefined) : undefined);
}

function Plus({
	label,
	busy = false,
	onPress,
}: {
	readonly label: string;
	readonly busy?: boolean;
	readonly onPress: () => void;
}) {
	return (
		<Tip label={label}>
			<SidebarMenuAction
				aria-busy={busy}
				aria-label={label}
				className={cn("text-muted-foreground", styles.plus)}
				data-threads-new=""
				onClick={onPress}
				type="button"
			>
				{busy ? <Spinner /> : <PlusIcon />}
			</SidebarMenuAction>
		</Tip>
	);
}
