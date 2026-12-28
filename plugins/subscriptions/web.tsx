// In the page, for owners: a line for each account above the sidebar's foot (or a gauge in it), every account's
// limits on Usage's page, a preference and two commands.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	type Command,
	Components,
	command,
	componentOf,
	DockToRightIcon,
	pageHold,
	useAction,
	useCommand,
	useMe,
} from "@earendil-works/pi-roam/v1/web";
import { preferenceView, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { AccountsSection } from "./accounts.tsx";
import { RailPanelPreference } from "./contract.ts";
import { SubscriptionsIcon } from "./icon.tsx";
import { messages } from "./messages.ts";
import { Accounts } from "./pages.ts";
import { subscriptionsPlugin } from "./plugin.ts";
import { openPreferences, useOldSection } from "./preferences-link.ts";
import { RailPanelRow } from "./preferences.tsx";
import { Sidebar } from "./sidebar.tsx";
import "./drawn/layout.css";

export const ToggleSidebarSubscriptionsCommand: Command = {
	id: subscriptionsPlugin.id("toggle-sidebar"),
	title: messages.message("commandToggleSidebar"),
	icon: DockToRightIcon,
};

export const OpenSubscriptionsSettingsCommand: Command = {
	id: subscriptionsPlugin.id("open-settings"),
	title: messages.message("commandOpenSettings"),
	icon: SubscriptionsIcon,
};

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	pageHold(self, PageHold);
	command(self, ToggleSidebarSubscriptionsCommand);
	command(self, OpenSubscriptionsSettingsCommand);
	self.contribute(Components, [componentOf(Accounts, AccountsSection)]);
	preferenceView(self, {
		preference: RailPanelPreference,
		title: messages.message("railShowLabel"),
		group: messages.message("title"),
		description: messages.message("railShowDescription"),
		component: RailPanelRow,
	});
});

function useOwner(): boolean {
	const me = useMe();
	return me?.kind === "person" && me.owner;
}

const PageHold = () => (useOwner() ? <OwnerHold /> : null);

function OwnerHold() {
	const [shown, setShown] = usePreference(RailPanelPreference);
	const action = useAction();
	const toggle = () => void action.run((ctx) => setShown(!shown, ctx));
	useCommand(ToggleSidebarSubscriptionsCommand, toggle);
	useCommand(OpenSubscriptionsSettingsCommand, openPreferences);
	useOldSection("subscriptions");
	return <Sidebar onToggle={toggle} shown={shown} />;
}
