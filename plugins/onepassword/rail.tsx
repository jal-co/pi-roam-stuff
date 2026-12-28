// The page's row in the coding app's sidebar.
import { PI_WORKSPACE, type ThingId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { plugin, useLinks, useMessages, useThings } from "@earendil-works/pi-roam/v1/web";
import type { CodingRailRow, CodingRailSection } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { SecretsKind } from "./contract.ts";
import { KeyRoundIcon } from "./drawn/icons.js";
import { Rail } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import { onePasswordPlugin } from "./plugin.ts";
import styles from "./rail.module.css";

type RailProps = { readonly root: WorkspaceId };

/** Roam Secrets' own entry, which this page's takes the place of: it lists the same secrets. */
export const RoamSecretsEntry = plugin("roam.secrets").component<RailProps>("entry");

function SecretsEntry({ root }: RailProps) {
	const things = useThings(PI_WORKSPACE, { kind: SecretsKind });
	const thing = things.kind === "ready" ? things.rows[0]?.thing : undefined;
	return thing === undefined ? <Entry shown={false} /> : <LinkedEntry root={root} thing={thing} />;
}

function LinkedEntry({ root, thing }: RailProps & { readonly thing: ThingId }) {
	const links = useLinks();
	const route = useRoute();
	const shown = route.kind === "target" && route.target.kind === "thing" && route.target.thing === thing;
	return <Entry href={links.href({ kind: "thing", workspace: root, thing }, { kind: "app", app: CodingApp })} shown={shown} />;
}

function Entry({ href, shown }: { readonly href?: string; readonly shown: boolean }) {
	const { t } = useMessages(messages);
	return (
		<div className="font-sans" data-ui="onepassword">
			<Rail.Row asChild active={shown}>
				<a aria-current={shown ? "page" : undefined} data-secrets-entry="" href={href}>
					<KeyRoundIcon />
					<span className="flex-1 truncate">{t("title")}</span>
				</a>
			</Rail.Row>
		</div>
	);
}

export const SECRETS_SECTION: CodingRailSection = { slot: "header", part: onePasswordPlugin.id("entry"), order: 4, component: SecretsEntry };

/** The row the tree adds while the page shows is hidden: the one above carries the selection. */
export const SECRETS_ROW: CodingRailRow = { kind: SecretsKind.name, icon: () => <span className={styles.treeRow} /> };
