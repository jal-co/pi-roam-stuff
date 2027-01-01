// The button that sends a problem to be fixed, for the plugin that keeps a list of fixes: it draws it, and calls
// `onSent` once the fix is on its list. Two plugins share no code, so the same file is in jalco.command
// (`for-friction.ts`), which offers the button, and in jalco.friction (`contract.web.ts`), which places it.
import type { Context } from "@earendil-works/pi-roam/v1";
import { plugin } from "@earendil-works/pi-roam/v1/web";

export const FixButton = plugin("jalco.friction").component<{
	/** What is to be fixed, asked for as it is pressed. */
	readonly text: (context: Context) => Promise<string>;
	readonly onSent: () => void;
}>("fix");
