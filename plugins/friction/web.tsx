import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { BuildIcon, command, pageHold, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { FrictionKind, FrictionView } from "./contract.ts";
import { FrictionPage } from "./friction-page.tsx";
import { messages } from "./messages.ts";
import { FRICTION_ROW, FRICTION_SECTION, FrictionCommand, OpenFriction } from "./rail.tsx";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, FrictionKind, {
		title: messages.message("title"),
		icon: BuildIcon,
		views: [{ id: FrictionView, title: messages.message("title"), area: "main", component: FrictionPage, read: [] }],
	});
	self.contribute(CodingRailSections, [FRICTION_SECTION]);
	self.contribute(CodingRailRows, [FRICTION_ROW]);
	command(self, OpenFriction);
	pageHold(self, FrictionCommand);
});
