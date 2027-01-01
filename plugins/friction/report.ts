// What a retrospective found, as Autoretro has it written: a `##` section for each, with its proposal.
import { masked } from "./detect.ts";

const DETAIL_MAX = 1_000;

export type Finding = { readonly title: string; readonly detail: string };

export function findingsIn(report: string): Finding[] {
	const sections: { readonly title: string; readonly lines: string[] }[] = [];
	let fence: string | undefined;
	for (const line of report.split("\n")) {
		const mark = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
		if (mark !== undefined) fence = fence === undefined ? mark : mark.startsWith(fence) ? undefined : fence;
		const heading = fence === undefined ? /^ {0,3}## +(.+)$/.exec(line)?.[1] : undefined;
		if (heading !== undefined) sections.push({ title: heading.replace(/^\d+[.)]\s*/, "").replace(/\*\*/g, "").trim().slice(0, 200), lines: [] });
		else sections.at(-1)?.lines.push(line);
	}
	return sections.map(({ title, lines }) => {
		const body = lines.join("\n");
		const proposal = /\*\*Proposal:?\*\*:?\s*([\s\S]*?)(?=\n\s*[-*]?\s*\*\*Applies to|$)/.exec(body)?.[1] ?? body;
		return { title, detail: masked(proposal.replace(/\s+/g, " ").trim()).slice(0, DETAIL_MAX) };
	});
}
