// A header action in the coding rail, directly under AI Quota/Search, opening the saved-secrets app.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useComponent, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { SecretsApp } from "./contract.ts";
import { KeyRoundIcon } from "./drawn/icons.js";
import { Rail } from "./primitives.web.ts";
import { messages } from "./messages.ts";
import { Entry } from "./parts.ts";

/** The rail's entry to saved secrets; `root` is the place the rail is drawn from. */
export function SecretsRailEntry({ root }: { readonly root: WorkspaceId }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const route = useRoute();
	// Keep the place the reader is at (a session, a project or a thing) so Back returns right back to it.
	const target =
		route.kind === "target" || route.kind === "at" ? route.target : ({ kind: "workspace", workspace: root } as const);
	return (
		<div className="font-sans" data-ui="secrets">
			<Rail.Row
				data-secrets-rail-entry=""
				onClick={() => links.open(target, { kind: "app", app: SecretsApp })}
			>
				<KeyRoundIcon />
				<span className="flex-1 truncate">{t("appTitle")}</span>
			</Rail.Row>
		</div>
	);
}

/** The entry, or what a plugin whose page lists these secrets too puts in its place. */
export function RailEntry(props: { readonly root: WorkspaceId }) {
	const Drawn = useComponent(Entry);
	return Drawn === undefined ? null : <Drawn {...props} />;
}
