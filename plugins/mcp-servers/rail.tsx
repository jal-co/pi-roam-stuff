// The ways to the page: its row in the coding app's sidebar, and a command.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { type Command, useCommand, useLinks, useMessages, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { McpPageKind } from "./contract.ts";
import { SidebarMenuButton } from "./kit/kit.js";
import { McpIcon } from "./mcp-icon.tsx";
import { messages } from "./messages.ts";
import { mcpPagePlugin } from "./plugin.ts";
import styles from "./rail.module.css";

const IN_CODING = { kind: "app", app: CodingApp } as const;

export const OpenMcpPage: Command = { id: mcpPagePlugin.id("open"), title: messages.message("open"), icon: McpIcon };

/** The page's address, `undefined` while it is being found. */
function usePage() {
	const links = useLinks();
	const route = useRoute();
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	const things = useThings(PI_WORKSPACE, { kind: McpPageKind });
	const thing = things.kind === "ready" ? things.rows[0]?.thing : undefined;
	if (pi.kind !== "ready" || thing === undefined) return undefined;
	const target = { kind: "thing", workspace: pi.held.data.info.workspace, thing } as const;
	return {
		href: links.href(target, IN_CODING),
		open: () => links.open(target, IN_CODING),
		shown: route.kind === "target" && route.target.kind === "thing" && route.target.thing === thing,
	};
}

function McpEntry() {
	const { t } = useMessages(messages);
	const page = usePage();
	return (
		<div className="font-sans" data-ui="kit">
			<SidebarMenuButton asChild isActive={page?.shown === true}>
				<a aria-current={page?.shown ? "page" : undefined} data-mcp-entry="" href={page?.href}>
					<McpIcon />
					<span className="flex-1 truncate">{t("title")}</span>
				</a>
			</SidebarMenuButton>
		</div>
	);
}

export const MCP_SECTION: CodingRailSection = { slot: "header", part: mcpPagePlugin.id("entry"), order: 6, component: McpEntry };

/** The row the tree adds while the page shows is hidden: the one above carries the selection. */
export const MCP_ROW: CodingRailRow = { kind: McpPageKind.name, icon: () => <span className={styles.treeRow} /> };

export function McpCommand() {
	useCommand(OpenMcpPage, usePage()?.open);
	return null;
}
