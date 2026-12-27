// MCP servers to read in the tests: one with two tools, one that asks for a sign-in, and an Executor with apps.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { LIST_APPS } from "../executor.ts";

type Tool = { readonly name: string; readonly title?: string; readonly description: string };
type Answer = (tool: string, args: Record<string, unknown>) => Promise<unknown>;

export async function fakeMcp(tools: readonly Tool[], answer: Answer = async () => ({ content: [] })) {
	const server = createServer(async (request, response) => {
		if (request.method !== "POST") return void response.writeHead(405).end();
		let body = "";
		for await (const part of request) body += part;
		const { id, method, params } = JSON.parse(body);
		if (id === undefined) return void response.writeHead(202).end();
		const result =
			method === "initialize"
				? { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "fake", version: "1" } }
				: method === "tools/list"
					? { tools: tools.map((tool) => ({ ...tool, inputSchema: { type: "object" } })) }
					: method === "tools/call"
						? await answer(params.name, params.arguments)
						: {};
		response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id, result }));
	});
	return listening(server);
}

export async function signInMcp() {
	return listening(createServer((_request, response) => void response.writeHead(401, { "www-authenticate": "Bearer" }).end()));
}

async function listening(server: ReturnType<typeof createServer>) {
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	// A test that fails before it closes this must not keep the run open.
	server.unref();
	return {
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`,
		close: async () => {
			const closed = new Promise((done) => server.close(done));
			server.closeAllConnections();
			await closed;
		},
	};
}

const image = (color: string) => `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${color}"/></svg>`)}`;
const manyTools = Array.from({ length: 45 }, (_, each) => ({ name: `boards.action${each + 1}`, description: `Does board action ${each + 1}.` }));
const account = (id: string, label: string, app: string, status?: string) => ({ id, label, health: { apps: [{ app, check: status ? { status } : null }] } });

/** What Executor's own app answers, as its real one does but for what the page leaves out. */
export function executorTools(calls: string[] = []) {
	const apps = [
		{ id: "app_own", slug: "executor", name: "Executor", requirements: { accounts: { service: {} } } },
		{
			id: "app_boards",
			slug: "boards",
			name: "Boards (team)",
			requirements: { accounts: { boards: {} }, icons: [{ src: image("black"), theme: "light" }, { src: image("white"), theme: "dark" }, { src: "https://example.com/icon.png" }] },
		},
		{ id: "app_mail", slug: "mail", name: "Mail", requirements: { accounts: { mail: {} } } },
		{ id: "app_maps", slug: "maps", name: "Maps", requirements: { accounts: { maps: {} } } },
		{ id: "app_notes", slug: "notes", name: "Notes", requirements: {} },
	];
	return {
		executor: {
			organization: {
				inventory: async () => ({
					apps,
					accounts: [account("acc_own", "Your access", "app_own"), account("acc_boards", "Team workspace", "app_boards", "healthy"), account("acc_mail", "me@example.com", "app_mail", "credentials_rejected")],
					links: [{ app: "app_own", account: "acc_own" }, { app: "app_mail", account: "acc_mail" }],
					appLinks: [{ app: "app_boards", account: "acc_boards" }],
				}),
			},
			tools: {
				index: async ({ path }: { path: { app: string } }) => {
					if (path.app === "app_notes") throw new Error("down");
					if (path.app === "app_boards") return { items: manyTools, routers: [{ path: "" }, { path: "old", title: "Boards API", error: { _tag: "McpError" } }] };
					return { items: path.app === "app_mail" ? [{ name: "send", title: "Send mail", description: " Sends a letter. " }] : [], routers: [] };
				},
			},
			toolCalls: {
				filters: async () => ({ apps: [{ id: "app_own" }, { id: "app_boards" }] }),
				list: async ({ query }: { query: { app: string } }) => {
					calls.push(query.app);
					return { total: 1200, totalCapped: true, items: [{ startedAt: new Date(Date.now() - 3 * 3_600_000).toISOString() }] };
				},
			},
		},
	};
}

/** Runs the page's program as Executor would. */
export async function execute(code: string, tools: unknown) {
	const run = Object.getPrototypeOf(async () => {}).constructor("tools", code) as (tools: unknown) => Promise<unknown>;
	return { content: [], structuredContent: { status: "completed", execution: { ok: true, value: await run(tools) } } };
}

export async function fakeExecutor(asked: { count: number; fail?: boolean }) {
	const own = ["skills", "search", "describe", "call", "execute", "resume"].map((name) => ({ name, description: `Executor's ${name}.` }));
	return fakeMcp(own, async (tool, args) => {
		if (tool !== "execute" || args.code !== LIST_APPS) throw new Error(`unexpected call of ${tool}`);
		asked.count++;
		return asked.fail ? { content: [{ type: "text", text: "Out of capacity." }], isError: true } : execute(LIST_APPS, executorTools());
	});
}
