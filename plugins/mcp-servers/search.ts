import type { McpTool } from "@earendil-works/pi-roam/v1/mcp";

export type Found = { readonly shown: boolean; readonly tools: readonly McpTool[]; readonly byTool: boolean };

/** What of a server a search leaves: the tools that match, or all of them when only its name does. */
export function searched(query: string, names: readonly string[], tools: readonly McpTool[]): Found {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return { shown: true, tools, byTool: false };
	const has = (...texts: readonly string[]) => {
		const text = texts.join(" ").toLowerCase();
		return words.every((word) => text.includes(word));
	};
	const found = tools.filter((tool) => has(tool.name, tool.title, tool.description));
	if (found.length > 0) return { shown: true, tools: found, byTool: true };
	return { shown: has(...names), tools, byTool: false };
}
