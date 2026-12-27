// The pull requests page's address, and its search. Pure.

import { checkValue } from "@earendil-works/pi-roam/v1";
import type { RouteShape } from "@earendil-works/pi-roam/v1/web";
import { type Listed, PullRef } from "./pulls.ts";

export const TABS = { summary: "Summary", timeline: "Timeline", code: "Code" } as const;
export type Tab = keyof typeof TABS;
export const isTab = (value: string): value is Tab => Object.hasOwn(TABS, value);

export type PullsRoute = { readonly ref: PullRef; readonly tab: Tab } | undefined;

/** `/<owner>/<name>/<number>/<tab>`: the pull request beside the list. */
export const pullsRoute: RouteShape<PullsRoute> = {
	parse: ([owner, name, number, tab, ...inner]) => {
		if (owner === undefined) return { value: undefined, inner: [] };
		const ref = { repo: `${owner}/${name ?? ""}`, number: Number(number) };
		if (checkValue(PullRef, ref) !== undefined) return undefined;
		return { value: { ref, tab: tab !== undefined && isTab(tab) ? tab : "summary" }, inner };
	},
	format: (value) =>
		value === undefined
			? []
			: [...value.ref.repo.split("/"), String(value.ref.number), ...(value.tab === "summary" ? [] : [value.tab])],
};

/** Every word is somewhere in what the row shows. */
export function matches(row: Listed, words: string): boolean {
	const text =
		`${row.title} ${row.repo} #${row.number} ${row.author.login} ${row.labels.map((label) => label.name).join(" ")}`.toLowerCase();
	return words
		.toLowerCase()
		.split(/\s+/)
		.every((word) => text.includes(word));
}
