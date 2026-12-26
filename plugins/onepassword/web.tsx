import { defineFacet, Translations, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { appView, Components, componentOf, KeyIcon, plugin, requestForm, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { useRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { SecretsApp, UseItem } from "./contract.ts";
import { KeyRoundIcon, SidebarMenuButton } from "./kit/kit.js";
import { messages } from "./messages.ts";
import { KitPickSecret } from "./pick.tsx";
import { PickSecret } from "./pick-secret.ts";
import { onePasswordPlugin } from "./plugin.ts";
import { SecretsAppView } from "./secrets-app.tsx";
import { UseForm } from "./use-form.tsx";

type RailProps = { readonly root: WorkspaceId };

/** Roam Secrets' own entry, which this page's takes the place of: it lists the same secrets. */
const RoamSecretsEntry = plugin("roam.secrets").component<RailProps>("entry");

function RailEntry({ root }: RailProps) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const route = useRoute();
	// Where the reader is stays the page's place, so that Back returns there.
	const target = route.kind === "target" || route.kind === "at" ? route.target : ({ kind: "workspace", workspace: root } as const);
	return (
		<div className="font-sans" data-ui="kit">
			<SidebarMenuButton data-secrets-entry="" onClick={() => links.open(target, { kind: "app", app: SecretsApp })}>
				<KeyRoundIcon />
				<span className="flex-1 truncate">{t("title")}</span>
			</SidebarMenuButton>
		</div>
	);
}

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	requestForm(self, UseItem, UseForm, { title: messages.message("askTitle"), icon: KeyIcon, keepDraft: true });
	appView(self, { id: SecretsApp, title: messages.message("title"), icon: KeyIcon, component: SecretsAppView });
	self.contribute(CodingRailSections, [{ slot: "header", part: onePasswordPlugin.id("entry"), order: 4, component: RailEntry }]);
	self.contribute(Components, [componentOf(PickSecret, KitPickSecret), componentOf(RoamSecretsEntry, () => null, { replaces: true })]);
});
