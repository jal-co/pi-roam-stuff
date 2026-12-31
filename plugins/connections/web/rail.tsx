// The page's row in the coding app's sidebar.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection } from "@earendil-works/pi-roam/v1/web/coding";
import { PersonalKind } from "../contract.ts";
import { messages } from "../messages.ts";
import { ownPlugin } from "../plugin.ts";
import { Rail } from "../primitives.web.ts";
import styles from "../rail.module.css";
import { CableIcon } from "./cable-icon.tsx";
import { useConnectionsPage } from "./route.ts";

function Entry() {
	const { t } = useMessages(messages);
	const page = useConnectionsPage();
	const shown = page?.shown === true;
	return (
		<div className="font-sans" data-ui="connections">
			<Rail.Row active={shown} asChild>
				<a aria-current={shown ? "page" : undefined} data-connections-entry="" href={page?.href()}>
					<CableIcon />
					<span className="flex-1 truncate">{t("pageTitle")}</span>
				</a>
			</Rail.Row>
		</div>
	);
}

export const SECTION: CodingRailSection = {
	slot: "header",
	part: ownPlugin.id("entry"),
	order: 6,
	component: Entry,
};
/** The row the tree adds while the page shows is hidden: the one above carries the selection. */
export const ROW: CodingRailRow = { kind: PersonalKind.name, icon: () => <span className={styles.treeRow} /> };
