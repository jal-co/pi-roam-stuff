// What this plugin and Usage's page place in each other. Two plugins share no code, so the names are repeated there.
import { plugin } from "@earendil-works/pi-roam/v1/web";

/** Every account's limits, on Usage's page. */
export const Accounts = plugin("jalco.subscriptions").component<Record<never, never>>("accounts");

/** A button to Usage's page. Without that plugin there is none. */
export const UsageButton = plugin("jalco.usage").component<{ readonly onPress: () => void }>("button");
