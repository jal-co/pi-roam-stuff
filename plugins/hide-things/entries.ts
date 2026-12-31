// The entries of Global's Things list, as Pi Roam's Settings groups them: one thing by its name, several of a kind or an
// interface under its title.
import type { ManagedRow, ThingId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	groupRows,
	useKindGrouping,
	useKindIcon,
	useManagedThings,
	useNames,
} from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";

export type Entry = {
	readonly key: string;
	readonly name: string;
	/** Its kind, where another entry has the same name. */
	readonly kind: string | undefined;
	readonly Icon: ComponentType;
	readonly things: readonly ThingId[];
};

const kindOf = (row: ManagedRow) => row.kind;

const lower = (name: string) => name.toLocaleLowerCase();

/** The entries of `global`, nothing until they are known. */
export function useEntries(global: WorkspaceId): readonly Entry[] | undefined {
	const managed = useManagedThings(global);
	const grouping = useKindGrouping();
	const names = useNames();
	const iconOf = useKindIcon();
	if (managed.kind !== "ready" || grouping === undefined) return undefined;
	const entries = groupRows(managed.rows, kindOf, grouping).map(({ group, rows }) => {
		const things = rows.map((row) => row.thing);
		const only = rows.length === 1 ? rows[0] : undefined;
		if (only === undefined) return { key: group.key, name: group.title, kind: group.title, Icon: group.icon, things };
		return {
			key: group.key,
			name: names.thing(only.kind, only.name),
			kind: names.kind(only.kind),
			Icon: iconOf(only.kind),
			things,
		};
	});
	const byName = Map.groupBy(entries, ({ name }) => lower(name));
	return entries
		.map((entry) => {
			const shared = (byName.get(lower(entry.name))?.length ?? 0) > 1;
			return { ...entry, kind: shared && entry.kind !== entry.name ? entry.kind : undefined };
		})
		.toSorted((a, b) => a.name.localeCompare(b.name));
}
