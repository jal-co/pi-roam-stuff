// The MCP page in the coding app, and the ways to it.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { command, pageHold, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { McpPageKind, McpPageView } from "./contract.ts";
import { McpIcon } from "./mcp-icon.tsx";
import { McpPage } from "./mcp-page.tsx";
import { messages } from "./messages.ts";
import { MCP_ROW, MCP_SECTION, McpCommand, OpenMcpPage } from "./rail.tsx";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	thingPage(self, McpPageKind, {
		title: messages.message("title"),
		icon: McpIcon,
		views: [{ id: McpPageView, title: messages.message("title"), area: "main", component: McpPage, read: [] }],
	});
	self.contribute(CodingRailSections, [MCP_SECTION]);
	self.contribute(CodingRailRows, [MCP_ROW]);
	command(self, OpenMcpPage);
	pageHold(self, McpCommand);
});
