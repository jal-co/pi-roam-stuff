// The page's row in the coding app's sidebar.
import { PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { useLinks, useMessages, useThings } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection, RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "./kit/kit.js";
import { GithubMark } from "./github-mark.tsx";
import { messages } from "./messages.ts";
import { roamGitPlugin } from "./plugin.ts";
import { PullsKind } from "./pulls.ts";
import styles from "./pulls-rail.module.css";

function PullsRow({ root, model }: { readonly root: WorkspaceId; readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const things = useThings(PI_WORKSPACE, { kind: PullsKind });
	const thing = things.kind === "ready" ? things.rows[0]?.thing : undefined;
	const shown = model.state.useSelected({ kind: "thing", workspace: root, thing: thing ?? "" } as RailRow);
	if (thing === undefined) return null;
	return (
		<div data-ui="kit">
			<SidebarMenu className="font-sans">
				<SidebarMenuItem>
					<SidebarMenuButton asChild isActive={shown}>
						<a
							aria-current={shown ? "page" : undefined}
							href={links.href({ kind: "thing", workspace: root, thing }, { kind: "app", app: CodingApp })}
						>
							<GithubMark />
							<span className="flex-1">{t("pulls")}</span>
						</a>
					</SidebarMenuButton>
				</SidebarMenuItem>
			</SidebarMenu>
		</div>
	);
}

export const PULLS_SECTION: CodingRailSection = {
	slot: "body",
	part: roamGitPlugin.id("rail"),
	// After Command (5), before the pins (10).
	order: 6,
	component: PullsRow,
};

/** The row the tree adds while the page shows: marked, and hidden, as the one above carries the selection. */
export const PULLS_ROW: CodingRailRow = { kind: PullsKind.name, icon: () => <span className={styles.treeRow} /> };
