// The ways to the page: its row in the coding app's sidebar, with how much is open, and a command.
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { BuildIcon, type Command, useCommand, useHeld, useLinks, useMessages, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { FrictionKind, Log } from "./contract.ts";
import { messages } from "./messages.ts";
import { frictionPlugin } from "./plugin.ts";
import { Badge, Rail } from "./primitives.web.ts";
import styles from "./rail.module.css";

const IN_CODING = { kind: "app", app: CodingApp } as const;

export const OpenFriction: Command = { id: frictionPlugin.id("open"), title: messages.message("open"), icon: BuildIcon };

/** The page's address, `undefined` while it is being found. */
function usePage() {
	const links = useLinks();
	const route = useRoute();
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	const things = useThings(PI_WORKSPACE, { kind: FrictionKind });
	const thing = things.kind === "ready" ? things.rows[0]?.thing : undefined;
	if (pi.kind !== "ready" || thing === undefined) return undefined;
	const target = { kind: "thing", workspace: pi.held.data.info.workspace, thing } as const;
	return {
		href: links.href(target, IN_CODING),
		open: () => links.open(target, IN_CODING),
		shown: route.kind === "target" && route.target.kind === "thing" && route.target.thing === thing,
	};
}

/** Nothing for who may not read the log. */
function FrictionEntry() {
	const { t } = useMessages(messages);
	const page = usePage();
	const log = useHeld(Log, {}, ["problems"]);
	if (log.kind === "unavailable") return null;
	const open = log.kind === "ready" ? log.held.data.problems.filter(({ status }) => status === "open").length : 0;
	return (
		<div className="font-sans" data-ui="friction">
			<Rail.Row active={page?.shown === true} asChild>
				<a aria-current={page?.shown ? "page" : undefined} data-friction-entry="" href={page?.href}>
					<BuildIcon />
					<span className="flex-1 truncate">{t("title")}</span>
					{open === 0 ? null : <Badge>{open}</Badge>}
				</a>
			</Rail.Row>
		</div>
	);
}

export const FRICTION_SECTION: CodingRailSection = { slot: "header", part: frictionPlugin.id("entry"), order: 6, component: FrictionEntry };

/** The row the tree adds while the page shows is hidden: the one above carries the selection. */
export const FRICTION_ROW: CodingRailRow = { kind: FrictionKind.name, icon: () => <span className={styles.treeRow} /> };

export function FrictionCommand() {
	useCommand(OpenFriction, usePage()?.open);
	return null;
}
