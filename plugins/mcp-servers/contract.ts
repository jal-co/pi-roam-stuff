// What the page and the server share: the page's place, and what is behind an Executor.
import { arr, bool, int, lit, method, nul, obj, oneOf, Server, type Static, str, ThingId, union, viewer, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { McpTool } from "@earendil-works/pi-roam/v1/mcp";
import { messages } from "./messages.ts";
import { mcpPagePlugin } from "./plugin.ts";

export { messages };

/** The page's place in the coding app, one per Pi. It holds nothing. */
export const McpPageKind = mcpPagePlugin.thing("page", {
	version: 1,
	input: obj({}),
	ticks: { open: { label: messages.message("open"), for: "people", gives: [], atLeast: viewer } },
	seed: { name: "MCP servers", input: {} },
});
export const McpPageView = mcpPagePlugin.view("page");

/** What Executor found when it last tried an account; `unchecked`: it never did. */
export const AccountStatus = oneOf("healthy", "credentials_rejected", "forbidden", "upstream_unavailable", "check_failed", "unchecked");
export type AccountStatus = Static<typeof AccountStatus>;

/** An app Executor routes to. */
export const ExecutorApp = obj({
	id: str(),
	slug: str(),
	name: str(),
	/** Images as `data:` addresses, by the theme they are drawn for (`null`: any). */
	icons: arr(obj({ src: str(), theme: union([lit("light"), lit("dark"), nul()]) })),
	accounts: arr(obj({ label: str(), status: AccountStatus })),
	/** It asks for an account and has none. */
	needsAccount: bool(),
	/** `null`: Executor couldn't list them. */
	tools: union([arr(McpTool), nul()]),
	/** The parts of it whose tools couldn't be listed. */
	unlisted: arr(str()),
	/** Its calls in the last 7 days; `null` for Executor's own app, which this page calls itself. */
	calls: union([obj({ count: int({ min: 0 }), capped: bool(), last: union([str(), nul()]) }), nul()]),
});
export type ExecutorApp = Static<typeof ExecutorApp>;
export const ExecutorApps = arr(ExecutorApp);

export const ExecutorAnswer = union([
	obj({ kind: lit("read"), readAt: int({ min: 0 }), apps: ExecutorApps }),
	obj({ kind: lit("failed"), detail: str() }),
]);
export type ExecutorAnswer = Static<typeof ExecutorAnswer>;

/** Reads an Executor over the connection Pi already has to it. Only an owner may. */
export const ExecutorReader = mcpPagePlugin.remote("executor", {
	version: 1,
	params: {},
	hostAddress: () => Server({}),
	admission: obj({}),
	methods: {
		/** `fresh` asks Executor again; without it an answer of the last minutes will do. */
		read: method(obj({ workspace: WorkspaceId, server: ThingId, fresh: bool() }), ExecutorAnswer),
	},
});
