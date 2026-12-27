// On the server: Executor is asked over the connection Pi keeps to it, so there is no key of its own here.
import { defineFacet, type ThingId, withTicks } from "@earendil-works/pi-roam/v1";
import { type McpServerId, McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import { admitOwner, ServerRuntime, thingServer } from "@earendil-works/pi-roam/v1/server";
import { type ExecutorAnswer, ExecutorReader, McpPageKind } from "./contract.ts";
import { appsOf, LIST_APPS } from "./executor.ts";

/** Each read is a few seconds and lines in Executor's own log, so opening the page again soon doesn't ask again. */
const KEEP_MS = 5 * 60_000;

export default defineFacet((host) => {
	thingServer(host, McpPageKind, { implement: () => ({}) });
	const kept = new Map<ThingId, Extract<ExecutorAnswer, { kind: "read" }>>();
	host.serve(
		ExecutorReader,
		(_params, _principal, _admitted, self) => {
			const runtime = self.registry(ServerRuntime);
			return {
				read: async ({ workspace, server, fresh }, ctx) => {
					const last = kept.get(server);
					if (!fresh && last !== undefined && Date.now() - last.readAt < KEEP_MS) return last;
					const answer = await runtime.value.host.root(async (root) => {
						const executor = withTicks(await root.get(McpServerKind.contract, { workspace, thing: server as McpServerId }), "use");
						return executor?.call({ tool: "execute", arguments: { code: LIST_APPS } }, root);
					}, ctx);
					const apps = appsOf(answer);
					if (typeof apps === "string") return { kind: "failed", detail: apps };
					const read = { kind: "read" as const, readAt: Date.now(), apps };
					kept.set(server, read);
					return read;
				},
			};
		},
		{ admit: admitOwner },
	);
});
