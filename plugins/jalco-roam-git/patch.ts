// A file's changed lines as GitHub sends them (hunks alone, no head), read into rows. Each side's code is gathered too,
// so the page colours it as one text. Pure.

export type Side = "old" | "new";

export type Row =
	| { readonly kind: "hunk"; readonly text: string }
	| {
			readonly kind: "line";
			readonly change: "same" | "add" | "remove";
			readonly text: string;
			/** Its number on each side it is on. */
			readonly old?: number;
			readonly new?: number;
			/** Its place in each side's code. */
			readonly at: { readonly old?: number; readonly new?: number };
	  };

export type Patch = { readonly rows: readonly Row[]; readonly old: readonly string[]; readonly new: readonly string[] };

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/;

export function readPatch(patch: string): Patch {
	const rows: Row[] = [];
	const sides = { old: [] as string[], new: [] as string[] };
	let before = 0;
	let after = 0;
	for (const line of patch === "" ? [] : patch.split("\n")) {
		const hunk = HUNK.exec(line);
		if (hunk !== null) {
			before = Number(hunk[1]);
			after = Number(hunk[2]);
			rows.push({ kind: "hunk", text: hunk[3] === "" ? `Line ${after}` : `Line ${after}: ${hunk[3]}` });
			continue;
		}
		const text = line.slice(1);
		if (line.startsWith("+"))
			rows.push({ kind: "line", change: "add", text, new: after++, at: { new: sides.new.push(text) - 1 } });
		else if (line.startsWith("-"))
			rows.push({ kind: "line", change: "remove", text, old: before++, at: { old: sides.old.push(text) - 1 } });
		else if (!line.startsWith("\\"))
			rows.push({
				kind: "line",
				change: "same",
				text,
				old: before++,
				new: after++,
				at: { old: sides.old.push(text) - 1, new: sides.new.push(text) - 1 },
			});
	}
	return { rows, ...sides };
}

/** The rows side by side: a run of removed lines beside the added ones after it, by their places in `rows`. */
export function paired(
	rows: readonly Row[],
): readonly (readonly [left: number | undefined, right: number | undefined])[] {
	const pairs: [number | undefined, number | undefined][] = [];
	for (let at = 0; at < rows.length; ) {
		const removed: number[] = [];
		const added: number[] = [];
		const is = (index: number, change: "add" | "remove") => {
			const row = rows[index];
			return row?.kind === "line" && row.change === change;
		};
		while (is(at, "remove")) removed.push(at++);
		while (is(at, "add")) added.push(at++);
		if (removed.length === 0 && added.length === 0) {
			pairs.push([at, at]);
			at++;
			continue;
		}
		for (let each = 0; each < Math.max(removed.length, added.length); each++)
			pairs.push([removed[each], added[each]]);
	}
	return pairs;
}
