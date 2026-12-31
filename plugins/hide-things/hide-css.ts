// The one place that relies on how Pi Roam draws the list. It has no extension point that leaves an entry out, so a rule
// hides the entry's item by the markers Pi Roam puts on it. If an update renames one, the entry shows again.
import type { Entry } from "./entries.ts";

/** The rule that hides `entries` in the Settings of the workspace `workspace`, and nowhere else. */
export function hideCss(workspace: string, entries: readonly Pick<Entry, "key" | "things">[]): string {
	if (entries.length === 0) return "";
	const marked = (name: string, value: string) => `[data-things-${name}=${JSON.stringify(value)}]`;
	// A group folds away once it has one thing left, and its things have rows of their own while it is open.
	const markers = entries.flatMap(({ key, things }) => [
		marked("kind-group", key),
		marked("interface-group", key),
		...things.flatMap((thing) => [marked("row", thing), marked("kind-item", thing)]),
	]);
	return `${marked("workspace-settings", workspace)} [data-things-list] > li:has(> :is(${markers.join(", ")})) { display: none; }`;
}
