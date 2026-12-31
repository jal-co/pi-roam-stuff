import { arr, str } from "@earendil-works/pi-roam/v1";
import { hideThingsPlugin } from "./plugin.ts";

/** What a person hid, by the key of its entry: a kind's name, or an interface's where the list groups its kinds. */
export const HiddenEntries = hideThingsPlugin.preference<string[]>("hidden", {
	version: 1,
	schema: arr(str({ max: 200 }), { max: 500 }),
	default: [],
});
