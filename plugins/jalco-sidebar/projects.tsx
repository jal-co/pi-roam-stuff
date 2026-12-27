// The repositories the owner added: the + of the list's heading, which opens Pi's own folder picker in the command menu,
// and what takes one off the list again.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useOpenCommandMenu } from "@earendil-works/pi-roam/v1/web/commands";
import { LocationPage } from "@earendil-works/pi-roam/v1/web/sessions";
import { ActionError } from "./action-error.tsx";
import { type Project, Projects } from "./contract.ts";
import { Button, cn, PlusIcon, SidebarGroupAction, Spinner } from "./kit/kit.js";
import { messages } from "./messages.ts";
import type { RepoName } from "./repos.tsx";
import styles from "./threads.module.css";
import { Tip } from "./tip.tsx";

const READ = ["projects"] as const;
const NO_READ = [] as const;
const NONE: readonly Project[] = [];

/** The added repositories; none for anyone but the owner. */
export function useProjects(root: WorkspaceId): readonly Project[] {
	const hold = useHeld(Projects, { workspace: root }, READ);
	return hold.kind === "ready" ? (hold.held.data.projects.rows as readonly Project[]) : NONE;
}

export function AddProject({
	root,
	onAdded,
}: {
	readonly root: WorkspaceId;
	readonly onAdded: (key: string) => void;
}) {
	const { t } = useMessages(messages);
	const hold = useHeld(Projects, { workspace: root }, NO_READ);
	const projects = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(projects);
	const open = useOpenCommandMenu();
	if (projects === undefined || open === undefined) return null;
	const pick = () =>
		open({
			title: t("addProject"),
			page: (
				<LocationPage
					onChange={(choice) =>
						void action.run(async (ctx) => {
							if (choice.kind !== "folder") throw new Error(t("noFolder"));
							const key = await projects.plain.add(choice.location, ctx);
							if (key === null) throw new Error(t("notRepository", choice.location.folder));
							onAdded(key);
						})
					}
					value={null}
					workspace={root}
				/>
			),
		});
	return (
		<>
			<Tip label={t("addProject")}>
				<SidebarGroupAction
					aria-busy={action.pending}
					aria-label={t("addProject")}
					className={cn("text-muted-foreground", styles.add)}
					data-threads-add=""
					onClick={pick}
					type="button"
				>
					{action.pending ? <Spinner /> : <PlusIcon />}
				</SidebarGroupAction>
			</Tip>
			<ActionError action={action} />
		</>
	);
}

export function RemoveProject({ root, repo }: { readonly root: WorkspaceId; readonly repo: RepoName }) {
	const { t } = useMessages(messages);
	const hold = useHeld(Projects, { workspace: root }, NO_READ);
	const projects = hold.kind === "ready" ? hold.held : undefined;
	const action = useAction(projects);
	if (projects === undefined) return null;
	return (
		<>
			<Button
				aria-label={t("removeProject", repo.name)}
				className="text-muted-foreground"
				data-threads-remove=""
				disabled={action.pending}
				onClick={() => void action.run((ctx) => projects.plain.remove({ key: repo.key }, ctx))}
				size="xs"
				variant="ghost"
			>
				{t("remove")}
			</Button>
			<ActionError action={action} />
		</>
	);
}
