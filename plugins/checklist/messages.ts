// The plugin's texts people read: the kind's and its ticks' labels, and the words of the inline checklist card.

import { checklistPlugin } from "./plugin.ts";

export const messages = checklistPlugin.messages({
	en: {
		kindTitle: "Checklist",
		view: "Checklist",
		tickRead: "Read",
		tickEdit: "Edit",
		cardTitle: "Checklist",
		cardUpdated: "Updated the checklist",
		cardUpdating: "Updating the checklist",
		cardUpdatedTimes: (count: number, place: "first" | "later") =>
			`${place === "first" ? "Updated" : "updated"} the checklist${count === 1 ? "" : ` ${String(count)} times`}`,
		doneOf: (done: number, total: number) => `${String(done)} of ${String(total)} done`,
		showAll: "Show the whole checklist",
		pending: "To do",
		active: "Now",
		done: "Done",
	},
	de: {
		kindTitle: "Checkliste",
		view: "Checkliste",
		tickRead: "Lesen",
		tickEdit: "Bearbeiten",
		cardTitle: "Checkliste",
		cardUpdated: "Checkliste aktualisiert",
		cardUpdating: "Checkliste wird aktualisiert",
		cardUpdatedTimes: (count: number) => `Checkliste ${count === 1 ? "" : `${String(count)} Mal `}aktualisiert`,
		doneOf: (done: number, total: number) => `${String(done)} von ${String(total)} erledigt`,
		showAll: "Ganze Checkliste zeigen",
		pending: "Offen",
		active: "Jetzt",
		done: "Erledigt",
	},
});
