import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, componentOf, KeyIcon, requestForm, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { SecretsKind, SecretsView, UseItem } from "./contract.ts";
import { messages } from "./messages.ts";
import { KitPickSecret } from "./pick.tsx";
import { PickSecret } from "./pick-secret.ts";
import { RoamSecretsEntry, SECRETS_ROW, SECRETS_SECTION } from "./rail.tsx";
import { SecretsPage } from "./secrets-page.tsx";
import { UseForm } from "./use-form.tsx";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	requestForm(self, UseItem, UseForm, { title: messages.message("askTitle"), icon: KeyIcon, keepDraft: true });
	thingPage(self, SecretsKind, {
		title: messages.message("title"),
		icon: KeyIcon,
		views: [{ id: SecretsView, title: messages.message("title"), area: "main", component: SecretsPage, read: [] }],
	});
	self.contribute(CodingRailSections, [SECRETS_SECTION]);
	self.contribute(CodingRailRows, [SECRETS_ROW]);
	self.contribute(Components, [componentOf(PickSecret, KitPickSecret), componentOf(RoamSecretsEntry, () => null, { replaces: true })]);
});
