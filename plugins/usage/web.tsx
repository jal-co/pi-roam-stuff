// Usage in the page: its page in the coding app, and the ways to it.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Components, command, componentOf, pageHold, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { UsageKind, UsageView } from "./contract.ts";
import { UsageIcon } from "./icon.tsx";
import { messages } from "./messages.ts";
import { UsageButton } from "./pages.ts";
import { OpenUsage, ToUsage, USAGE_ROW, USAGE_SECTION, UsageCommand } from "./rail.tsx";
import { UsagePage } from "./usage-page.tsx";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, UsageKind, {
		title: messages.message("title"),
		icon: UsageIcon,
		views: [{ id: UsageView, title: messages.message("title"), area: "main", component: UsagePage, read: [] }],
	});
	self.contribute(CodingRailSections, [USAGE_SECTION]);
	self.contribute(CodingRailRows, [USAGE_ROW]);
	self.contribute(Components, [componentOf(UsageButton, ToUsage)]);
	command(self, OpenUsage);
	pageHold(self, UsageCommand);
});
