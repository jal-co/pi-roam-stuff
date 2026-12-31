import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { requestForm, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { preferenceSection } from "@earendil-works/pi-roam/v1/web/preferences";
import { composerPart, entryRenderer } from "@earendil-works/pi-roam/v1/web/transcript";
import { ConnectorRequest } from "./connector.ts";
import { ConnectionsKind, PersonalKind } from "./contract.ts";
import { ConnectionsNote, ConnectorNote, PrivateNote, ResultNote, UnclearNote, WithheldNote } from "./entries.ts";
import { messages } from "./messages.ts";
import { ownPlugin } from "./plugin.ts";
import { ApprovalRequest, ConnectRequest, ConsentRequest } from "./requests.ts";
import { connectionsPlugin } from "./stored.ts";
import { CableIcon } from "./web/cable-icon.tsx";
import { ConnectionsEntry } from "./web/chat-card.tsx";
import { connectionCommands } from "./web/commands.tsx";
import { ConnectDescription, ConnectForm } from "./web/connect-card.tsx";
import { ConsentDescription, ConsentForm } from "./web/consent-form.tsx";
import { accountMentions } from "./web/mention.tsx";
import { ConnectionsPage } from "./web/page.tsx";
import { QuestionDescription, QuestionForm } from "./web/question-form.tsx";
import { ROW, SECTION } from "./web/rail.tsx";
import { ResultEntry } from "./web/result-entry.tsx";
import { ConnectorDescription, ConnectorEntry, ConnectorForm } from "./web/review.tsx";
import { shape } from "./web/route.ts";
import { SettingsRow } from "./web/settings.tsx";
import { FirstConnection } from "./web/start.tsx";
import { ConnectionsStatus } from "./web/status.tsx";
import { PrivateEntry, UnclearEntry, WithheldEntry } from "./web/withheld-entry.tsx";
import "./drawn/layout.css";

export default defineFacet((_host, self) => {
	thingPage(self, ConnectionsKind, {
		title: messages.message("kindTitle"),
		icon: CableIcon,
		views: [],
		configuration: true,
		settings: { component: SettingsRow },
		status: { component: ConnectionsStatus },
	});
	thingPage(self, PersonalKind, {
		title: messages.message("kindTitle"),
		icon: CableIcon,
		views: [
			{
				id: ownPlugin.view("page"),
				title: messages.message("pageTitle"),
				area: "main",
				component: ConnectionsPage,
				route: shape,
				read: [],
			},
		],
		configuration: true,
		settings: { component: SettingsRow },
	});
	preferenceSection(self, {
		name: "connections",
		title: messages.message("pageTitle"),
		icon: CableIcon,
		component: SettingsRow,
	});
	self.contribute(CodingRailSections, [SECTION]);
	self.contribute(CodingRailRows, [ROW]);
	connectionCommands(self);
	accountMentions(self);
	composerPart(self, { slot: "below", part: connectionsPlugin.id("first"), component: FirstConnection });
	requestForm(self, ApprovalRequest, QuestionForm, {
		title: messages.message("questionTitle"),
		icon: CableIcon,
		description: QuestionDescription,
	});
	requestForm(self, ConsentRequest, ConsentForm, {
		title: messages.message("questionTitle"),
		icon: CableIcon,
		description: ConsentDescription,
	});
	requestForm(self, ConnectRequest, ConnectForm, {
		title: messages.message("questionTitle"),
		icon: CableIcon,
		description: ConnectDescription,
	});
	requestForm(self, ConnectorRequest, ConnectorForm, {
		title: messages.message("questionTitle"),
		icon: CableIcon,
		description: ConnectorDescription,
	});
	entryRenderer(self, ConnectionsNote, ConnectionsEntry);
	entryRenderer(self, ConnectorNote, ConnectorEntry);
	entryRenderer(self, WithheldNote, WithheldEntry);
	entryRenderer(self, PrivateNote, PrivateEntry);
	entryRenderer(self, UnclearNote, UnclearEntry);
	entryRenderer(self, ResultNote, ResultEntry);
	self.contribute(Translations, messages.translations);
});
