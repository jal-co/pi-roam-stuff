// A file's diff: in one column or side by side, coloured as each side's own text. A line's number starts a comment on
// it, and with Shift takes the lines between; threads and the comment being written show under their line.

import { CodeLines, codeLanguage, type ShownLines, useCodeColors } from "@earendil-works/pi-roam/v1/web";
import { memo, type ReactNode, useCallback, useMemo, useState } from "react";
import styles from "./diff.module.css";
import { type Patch, paired, type Row, type Side } from "./patch.ts";

export type Lines = { readonly side: Side; readonly from: number; readonly to: number };

type Line = Extract<Row, { kind: "line" }>;
const SIGNS = { same: " ", add: "+", remove: "-" } as const;
const NO_COLORS = { from: 0, lines: [] };

export const Diff = memo(function Diff({
	patch,
	path,
	split,
	picked,
	onPick,
	under,
}: {
	readonly patch: Patch;
	readonly path: string;
	readonly split: boolean;
	readonly picked: Lines | undefined;
	/** None: its lines take no comments. */
	readonly onPick: ((lines: Lines) => void) | undefined;
	/** What shows under a line of a side. */
	readonly under: (side: Side, line: number) => ReactNode;
}) {
	const { rows } = patch;
	const pairs = useMemo(() => (split ? paired(rows) : rows.map((_, at) => [at, at] as const)), [rows, split]);
	const blank = useMemo(() => pairs.map(() => ""), [pairs]);
	const [shown, setShown] = useState<ShownLines>();
	const language = codeLanguage(path);
	/** The lines of `side`'s code on screen. */
	const inView = (side: Side): ShownLines | undefined => {
		if (shown === undefined) return undefined;
		const places = pairs.slice(shown.from, shown.to).flatMap((pair) =>
			pair.flatMap((at) => {
				const row = at === undefined ? undefined : rows[at];
				return row?.kind === "line" && row.at[side] !== undefined ? [row.at[side]] : [];
			}),
		);
		return places.length === 0 ? { from: 0, to: 0 } : { from: Math.min(...places), to: Math.max(...places) + 1 };
	};
	const before = useCodeColors(
		useMemo(() => patch.old.join("\n"), [patch]),
		language,
		inView("old"),
	);
	const after = useCodeColors(
		useMemo(() => patch.new.join("\n"), [patch]),
		language,
		inView("new"),
	);

	const draw = useCallback(
		(index: number) => {
			const [left, right] = pairs[index]!;
			const first = rows[(left ?? right)!]!;
			if (first.kind === "hunk") return <div className={styles.hunk}>{first.text}</div>;
			const code = (row: Line, side: Side) => {
				const colors = side === "old" ? before : after;
				const tokens = colors.lines[row.at[side]! - colors.from];
				return (
					<span className={styles.code}>
						{tokens === undefined
							? row.text
							: tokens.map((token, at) => (
									<span key={at} style={token.color === undefined ? undefined : { color: token.color }}>
										{token.content}
									</span>
								))}
					</span>
				);
			};
			const number = (row: Line, side: Side) => {
				const line = row[side];
				if (line === undefined) return <span aria-hidden className={styles.number} />;
				if (onPick === undefined) return <span className={styles.number}>{line}</span>;
				return (
					<button
						aria-label={`Comment on line ${line}${side === "old" ? " as it was" : ""}`}
						className={styles.number}
						onClick={(event) => {
							const from = event.shiftKey && picked?.side === side ? picked.from : line;
							onPick({ side, from: Math.min(from, line), to: Math.max(from, line) });
						}}
						type="button"
					>
						{line}
					</button>
				);
			};
			const isPicked = (row: Line) => {
				const line = picked === undefined ? undefined : row[picked.side];
				return (line !== undefined && line >= picked!.from && line <= picked!.to) || undefined;
			};
			const half = (at: number | undefined, side: Side) => {
				const row = at === undefined ? undefined : rows[at];
				if (row?.kind !== "line") return <div className={styles.half} data-change="none" />;
				return (
					<div className={styles.half} data-change={row.change} data-picked={isPicked(row)}>
						{number(row, side)}
						<span aria-hidden className={styles.sign}>
							{SIGNS[row.change]}
						</span>
						{code(row, side)}
					</div>
				);
			};
			const lines = [...new Set([left, right])].flatMap((at) => {
				const row = at === undefined ? undefined : rows[at];
				return row?.kind === "line" ? [row] : [];
			});
			const below = lines.flatMap((row) =>
				(["old", "new"] as const).flatMap((side) => {
					const found = row[side] === undefined ? null : under(side, row[side]);
					return found === null
						? []
						: [
								<div className={styles.under} key={side}>
									{found}
								</div>,
							];
				}),
			);
			return (
				<>
					{split ? (
						<div className={styles.pair}>
							{half(left, "old")}
							{half(right, "new")}
						</div>
					) : (
						<div className={styles.row} data-change={first.change} data-picked={isPicked(first)}>
							{number(first, "old")}
							{number(first, "new")}
							<span aria-hidden className={styles.sign}>
								{SIGNS[first.change]}
							</span>
							{code(first, first.change === "remove" ? "old" : "new")}
						</div>
					)}
					{below}
				</>
			);
		},
		[pairs, rows, split, before, after, onPick, picked, under],
	);
	return (
		<div className={styles.diff} data-selectable="" data-split={split || undefined}>
			<CodeLines colors={NO_COLORS} line={draw} lines={blank} onShown={setShown} />
		</div>
	);
});

/** The last lines a thread is about, as the diff had them. */
export function Hunk({ text }: { readonly text: string }) {
	return (
		<div className={styles.excerpt} data-selectable="">
			{text.split("\n").map((line, at) => (
				<div data-change={line.startsWith("+") ? "add" : line.startsWith("-") ? "remove" : "same"} key={at}>
					{line === "" ? " " : line}
				</div>
			))}
		</div>
	);
}
