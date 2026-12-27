// The Secrets page's list: the items by the category 1Password gives them, and what tells two of one name apart.
import type { ItemRef, PageItem, PageState } from "./contract.ts";

export const keyOf = ({ vault, item }: ItemRef) => `${vault}/${item}`;

export type Row = Pick<PageItem, "vault" | "item" | "title" | "vaultName"> & { readonly gone: boolean; readonly detail: string | undefined };
export type Group = { readonly name: string; readonly rows: readonly Row[] };
export type Grouped = { readonly allowed: readonly Row[]; readonly groups: readonly Group[] };

const NAMES = new Map(Object.entries({
	API_CREDENTIAL: "API credentials",
	DATABASE: "Databases",
	DOCUMENT: "Documents",
	LOGIN: "Logins",
	PASSWORD: "Passwords",
	SECURE_NOTE: "Secure notes",
	SERVER: "Servers",
	SOFTWARE_LICENSE: "Software licenses",
	SSH_KEY: "SSH keys",
}));

export function categoryName(category: string): string {
	const words = category.replaceAll("_", " ").toLowerCase();
	return NAMES.get(category) ?? (words === "" ? "Other" : words[0]!.toUpperCase() + words.slice(1));
}

const dayOf = ({ added }: PageItem) => (added === "" ? "" : new Date(added).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }));

/** For each item that shares its name: when it was added, and the end of its id where that is the same too. */
export function detailsOf(items: readonly PageItem[]): Map<string, string> {
	const details = new Map<string, string>();
	for (const same of Map.groupBy(items, ({ title }) => title.toLowerCase()).values()) {
		if (same.length === 1) continue;
		const days = Map.groupBy(same, dayOf);
		for (const each of same) {
			const day = dayOf(each);
			const alone = day !== "" && days.get(day)!.length === 1;
			details.set(keyOf(each), [day === "" ? "" : `Added ${day}`, alone ? "" : `ID …${each.item.slice(-4)}`].filter(Boolean).join(", "));
		}
	}
	return details;
}

/** The items `query` finds. Those of `first`, and what was allowed and is gone from 1Password, are one group of their own. */
export function groupsOf({ items, always }: PageState, query: string, first: ReadonlySet<string>): Grouped {
	const known = new Set(items.map(keyOf));
	const details = detailsOf(items);
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const finds = (...texts: readonly string[]) => words.every((word) => texts.join(" ").toLowerCase().includes(word));
	const row = (each: PageItem): Row => ({ ...each, gone: false, detail: details.get(keyOf(each)) });
	const found = items.filter(({ title, vaultName }) => finds(title, vaultName));
	const gone = always.filter((each) => !known.has(keyOf(each)) && finds(each.title, each.vaultName));
	return {
		allowed: [...gone.map((each) => ({ ...each, gone: true, detail: undefined })), ...found.filter((each) => first.has(keyOf(each))).map(row)],
		groups: [...Map.groupBy(found.filter((each) => !first.has(keyOf(each))), ({ category }) => categoryName(category))]
			.map(([name, group]) => ({ name, rows: group.map(row) }))
			.sort((a, b) => a.name.localeCompare(b.name)),
	};
}
