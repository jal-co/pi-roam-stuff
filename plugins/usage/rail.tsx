// The ways to the page: its row in the coding app's sidebar, a button for Subscriptions, and a command.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { type Command, useCommand, useLinks, useMessages, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { UsageKind } from "./contract.ts";
import { UsageIcon } from "./icon.tsx";
import { Button, SidebarMenuButton } from "./kit/kit.js";
import { messages } from "./messages.ts";
import { usagePlugin } from "./plugin.ts";
import styles from "./rail.module.css";

const IN_CODING = { kind: "app", app: CodingApp } as const;

export const OpenUsage: Command = { id: usagePlugin.id("open"), title: messages.message("open"), icon: UsageIcon };

/** The page's address, `undefined` while it is being found. */
function usePage() {
	const links = useLinks();
	const route = useRoute();
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	const things = useThings(PI_WORKSPACE, { kind: UsageKind });
	const thing = things.kind === "ready" ? things.rows[0]?.thing : undefined;
	if (pi.kind !== "ready" || thing === undefined) return undefined;
	const target = { kind: "thing", workspace: pi.held.data.info.workspace, thing } as const;
	return {
		href: links.href(target, IN_CODING),
		open: () => links.open(target, IN_CODING),
		shown: route.kind === "target" && route.target.kind === "thing" && route.target.thing === thing,
	};
}

function UsageEntry() {
	const { t } = useMessages(messages);
	const page = usePage();
	return (
		<div className="font-sans" data-ui="kit">
			<SidebarMenuButton asChild isActive={page?.shown === true}>
				<a aria-current={page?.shown ? "page" : undefined} data-usage-entry="" href={page?.href}>
					<UsageIcon />
					<span className="flex-1 truncate">{t("title")}</span>
				</a>
			</SidebarMenuButton>
		</div>
	);
}

export const USAGE_SECTION: CodingRailSection = { slot: "header", part: usagePlugin.id("entry"), order: 5, component: UsageEntry };

/** The row the tree adds while the page shows is hidden: the one above carries the selection. */
export const USAGE_ROW: CodingRailRow = { kind: UsageKind.name, icon: () => <span className={styles.treeRow} /> };

export function ToUsage({ onPress }: { readonly onPress: () => void }) {
	const { t } = useMessages(messages);
	const page = usePage();
	if (page === undefined) return null;
	return (
		<Button asChild className="text-muted-foreground" size="icon-sm" variant="ghost">
			<a aria-label={t("open")} data-usage-button="" href={page.href} onClick={onPress} title={t("open")}>
				<UsageIcon />
			</a>
		</Button>
	);
}

export function UsageCommand() {
	useCommand(OpenUsage, usePage()?.open);
	return null;
}
