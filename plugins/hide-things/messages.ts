// Every text a person reads.
import { hideThingsPlugin } from "./plugin.ts";

export const messages = hideThingsPlugin.messages({
	en: {
		row: "Choose what shows here",
		hidden: (count: number) => `${count} hidden`,
		title: "What shows in Things",
		showAll: "Show all",
		close: "Close",
	},
});
