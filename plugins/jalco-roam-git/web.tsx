// Roam Git's web facet: the Pull request pane as a side entry of a session view (with its watch control), its
// chip in a session's header and in a session's composer footer, the command menu's rows of sessions found by their
// pull request, the GitHub tools' Settings part and make form, and the plugin's texts.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CheckRow, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { composerPart, SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";
import { GithubToolsKind, WATCH_SWITCHES } from "./contract.ts";
import { PullRequestPane } from "./contract.web.ts";
import { GithubMark } from "./github-mark.tsx";
import { messages } from "./messages.ts";
import { paneRoute } from "./pane-route.ts";
import { roamGitPlugin } from "./plugin.ts";
import { ComposerChip, HeaderChip } from "./pr-chip.tsx";
import { pullRequestMentionPage } from "./pr-find-source.tsx";
import { PullRequestPaneView } from "./pr-pane.tsx";
import { PullsKind, PullsView } from "./pulls.ts";
import { PullsPage } from "./pulls-page.tsx";
import { PULLS_ROW, PULLS_SECTION } from "./pulls-rail.tsx";
import { pullsRoute } from "./pulls-route.ts";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	self.contribute(SessionParts, [
		sidePart({
			token: PullRequestPane,
			title: messages.message("paneTitle"),
			icon: GithubMark,
			component: PullRequestPaneView,
			route: paneRoute,
			// Drawing it again runs gh again: kept mounted while another view of its group shows.
			keepMounted: true,
		}),
		{ slot: "header", part: roamGitPlugin.id("chip"), component: HeaderChip },
	]);
	composerPart(self, { slot: "footer", part: roamGitPlugin.id("composer-chip"), component: ComposerChip });
	pullRequestMentionPage(self);
	switchesPage(self, GithubToolsKind, {
		makeRow: CheckRow,
		title: messages.message("toolsTitle"),
		icon: GithubMark,
		switches: WATCH_SWITCHES,
		note: messages.message("toolsNote"),
		hiddenLine: messages.message("toolsHidden"),
		labels: {
			watch: { label: messages.message("toolWatch") },
			unwatch: { label: messages.message("toolUnwatch") },
			watches: { label: messages.message("toolWatches") },
		},
	});
	thingPage(self, PullsKind, {
		title: messages.message("pulls"),
		icon: GithubMark,
		views: [
			{
				id: PullsView,
				title: messages.message("pulls"),
				area: "main",
				component: PullsPage,
				route: pullsRoute,
				read: [],
			},
		],
	});
	self.contribute(CodingRailSections, [PULLS_SECTION]);
	self.contribute(CodingRailRows, [PULLS_ROW]);
	self.contribute(Translations, messages.translations);
});
