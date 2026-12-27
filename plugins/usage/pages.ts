// What this plugin's page and Subscriptions place in each other. Two plugins share no code, so the names are repeated there.
import { plugin } from "@earendil-works/pi-roam/v1/web";

/** The accounts' limits, on this page. It draws nothing for who may not see them. */
export const Subscriptions = plugin("jalco.subscriptions").component<Record<never, never>>("accounts");

/** A button to this page, where the limits stand in the sidebar. */
export const UsageButton = plugin("jalco.usage").component<{ readonly onPress: () => void }>("button");
