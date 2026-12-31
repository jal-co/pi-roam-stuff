import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { pageHold, PiSettings } from "@earendil-works/pi-roam/v1/web";
import { usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { ChooseRow } from "./choose-row.tsx";
import { HiddenEntries } from "./contract.ts";
import { messages } from "./messages.ts";
import { hideThingsPlugin } from "./plugin.ts";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	self.contribute(PiSettings, [{ slot: "things", part: hideThingsPlugin.id("choose"), order: 90, component: ChooseRow }]);
	pageHold(self, KnowHidden);
});

/** Held for the page's life, so that what is hidden doesn't flash as Settings opens. */
function KnowHidden(): null {
	usePreference(HiddenEntries);
	return null;
}
