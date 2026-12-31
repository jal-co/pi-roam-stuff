// What stands behind an account at Executor: the person's apps there, whose account each uses, and whether that still
// signs in. Pi reads this by itself, past the rules for agents (`calls.ts`): so only what `READS` names, with nothing in
// it from an agent, and the answers go to the account's page alone.
import { type Added, serverOf } from "../added.ts";
import type { AppBehind, ServiceTool } from "../contract.ts";
import { isRecord } from "../json.ts";
import { connected, type Opens } from "./added.ts";
import { plain } from "./directory.ts";

const HOST = "mcp.executor.sh";
/** Executor's own app, with which one manages the others: it isn't one of them. */
const MANAGER = "executor";
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
/** All that Pi asks there by itself. Each only reads. */
const READS = ["context.get", "appManagement.list", "appAccounts.appList", "appAccounts.userList"] as const;
type Read = { readonly path: (typeof READS)[number]; readonly input: { readonly path?: object } };
const MOST_APPS = 50;
const READ_MS = 30_000;

export const isExecutor = ({ url }: Pick<Added, "url">): boolean => serverOf(url) === HOST;

/** An app as Executor lists it. Accounts are left out when it didn't say. */
export type SeenApp = Omit<AppBehind, "tools">;

/** Each app with the tools it has of its own: `linear_issues_list`, described as "Live Linear (linear). …". */
export function appsOf(tools: readonly ServiceTool[], seen: readonly SeenApp[] = []): AppBehind[] {
	const apps = new Map<string, AppBehind>(seen.map((app) => [app.id, { ...app, tools: [] }]));
	for (const { description, name } of tools) {
		const [, title = "", id = ""] = /^\w+ (.{1,200}?) \(([a-z0-9-]{1,63})\)\. /.exec(description) ?? [];
		if (!SLUG.test(id) || !name.startsWith(`${id.replaceAll("-", "_")}_`)) continue;
		const app = apps.get(id) ?? { id, title: plain(title, 80) || id, host: "", tools: [] };
		apps.set(id, { ...app, tools: [...app.tools, name] });
	}
	return [...apps.values()].sort((a, b) => a.title.localeCompare(b.title));
}

const list = (value: unknown): readonly Record<string, unknown>[] =>
	Array.isArray(value) ? value.filter(isRecord) : [];

/** Where an app's account goes, as the app says, for its logo. */
function hostOf(requirements: unknown): string {
	const accounts = isRecord(requirements) && isRecord(requirements.accounts) ? requirements.accounts : {};
	for (const one of Object.values(accounts)) {
		const definition = isRecord(one) && isRecord(one.definition) ? one.definition : {};
		for (const host of Array.isArray(definition.hosts) ? definition.hosts : [])
			if (typeof host === "string" && /^(?:\*\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host))
				return host.replace("*.", "");
	}
	return "";
}

/** Reads the person's apps and accounts there. `undefined` when the sign-in doesn't reach Executor's own app. */
export async function seenAt(added: Added, opens: Opens, context?: AbortSignal): Promise<SeenApp[] | undefined> {
	const limit = AbortSignal.timeout(READ_MS);
	const signal = context ? AbortSignal.any([context, limit]) : limit;
	return connected(added, opens, async (client) => {
		/** The answers in the order of the questions, `undefined` for one that failed. */
		const read = async (calls: readonly Read[]) => {
			if (calls.length === 0 || !calls.every(({ path }) => READS.includes(path))) return [];
			const asked = calls.map(({ input, path }) => ({ path: `tools.${MANAGER}.${path}`, input }));
			const { structuredContent } = await client.callTool("call", { calls: asked }, { signal, timeoutMs: READ_MS });
			const run = isRecord(structuredContent) ? structuredContent.execution : undefined;
			const answers = isRecord(run) && run.ok === true ? list(run.value) : [];
			return asked.map((_, at) => (answers[at]?.ok === true ? answers[at].value : undefined));
		};
		// Executor fills in the team by itself only for some sign-ins of its own app.
		const [found] = await read([{ path: "context.get", input: {} }]);
		const team =
			isRecord(found) && typeof found.organization === "string" ? { organization: found.organization } : {};
		const [all] = await read([{ path: "appManagement.list", input: { path: team } }]);
		if (!Array.isArray(all)) return undefined;
		const apps = list(all)
			.filter(({ slug }) => typeof slug === "string" && SLUG.test(slug) && slug !== MANAGER)
			.slice(0, MOST_APPS);
		// An app uses accounts of its own, which everybody works with, and those each person brings.
		const linked = await read(
			apps.flatMap(({ id }) =>
				(["appAccounts.appList", "appAccounts.userList"] as const).map((path) => ({
					path,
					input: { path: { ...team, app: id } },
				})),
			),
		);
		const of = apps.map((_, at) => [linked[at * 2], linked[at * 2 + 1]]);
		return apps.map(({ id, name, requirements, slug }, at) => ({
			id: String(slug),
			title: plain(String(name ?? ""), 80) || String(slug),
			host: hostOf(requirements),
			...(of[at]!.every((one) => one === undefined)
				? {}
				: {
						accounts: of[at]!.flatMap(list).flatMap(({ account, health, signIn }) => {
							if (!isRecord(account)) return [];
							const info = isRecord(health) && isRecord(health.info) ? health.info : {};
							const said = [info.email, info.username, account.label, info.displayName];
							const checks = isRecord(health) ? list(health.apps) : [];
							const check = checks.find(({ app }) => app === id)?.check;
							const refused =
								isRecord(check) && check.current === true && check.status === "credentials_rejected";
							return [
								{
									name: plain(String(said.find((one) => typeof one === "string" && one.trim()) ?? ""), 200),
									again: refused || (isRecord(signIn) && signIn.state === "reconnect"),
								},
							];
						}),
					}),
		}));
	});
}
