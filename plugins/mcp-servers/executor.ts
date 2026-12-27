// Executor's side: which server is one, the program it runs to list its apps, and what that answers.
import { checkValue } from "@earendil-works/pi-roam/v1";
import { type ExecutorApp, ExecutorApps } from "./contract.ts";

const OWN_TOOLS = ["skills", "search", "describe", "call", "execute"];

/** Whether a server is an Executor, by the tools it lists: people host it at addresses of their own. */
export function isExecutor(tools: readonly { readonly name: string }[]): boolean {
	return OWN_TOOLS.every((own) => tools.some(({ name }) => name === own));
}

/** Runs in Executor, through its `execute`. It only reads, and leaves out what the page doesn't show. Executor's own app is
 * well when it answers at all. */
export const LIST_APPS = `
const executor = tools.executor;
const { apps, accounts, links, appLinks } = await executor.organization.inventory({});
const active = await executor.toolCalls.filters({ query: { range: "7d" } }).then((found) => found.apps.map((app) => app.id), () => null);
return Promise.all(apps.map(async (app) => {
	const own = app.slug === "executor";
	const quiet = active !== null && !active.includes(app.id);
	const [index, calls] = await Promise.allSettled([
		executor.tools.index({ path: { app: app.id } }),
		own || active === null || quiet ? null : executor.toolCalls.list({ query: { app: app.id, range: "7d", limit: "1" } }),
	]);
	const ids = [...links, ...appLinks].filter((link) => link.app === app.id).map((link) => link.account);
	const used = accounts.filter((account) => ids.includes(account.id));
	const listed = index.status === "fulfilled" ? index.value : null;
	const counted = calls.status === "fulfilled" ? calls.value : null;
	return {
		id: app.id,
		slug: app.slug,
		name: app.name,
		icons: (app.requirements.icons || []).filter((icon) => icon.src.startsWith("data:image/")).map((icon) => ({ src: icon.src, theme: icon.theme || null })),
		accounts: used.map((account) => {
			const health = account.health && account.health.apps.find((each) => each.app === app.id);
			return { label: account.label, status: own ? "healthy" : (health && health.check && health.check.status) || "unchecked" };
		}),
		needsAccount: used.length === 0 && Object.keys(app.requirements.accounts || {}).length > 0,
		tools: listed && listed.items.map((tool) => ({ name: tool.name, title: tool.title || "", description: tool.description.trim().slice(0, 300) })),
		unlisted: listed ? listed.routers.filter((router) => router.error).map((router) => router.title || router.path || app.name) : [],
		calls: quiet && !own ? { count: 0, capped: false, last: null } : counted && { count: counted.total, capped: counted.totalCapped, last: counted.items.length > 0 ? counted.items[0].startedAt : null },
	};
}));
`;

type Ran = {
	readonly isError?: boolean;
	readonly content?: readonly { readonly text?: string }[];
	readonly structuredContent?: {
		readonly status?: string;
		readonly execution?: { readonly ok: boolean; readonly value?: unknown; readonly error?: { readonly message?: string } };
	};
};

/** The apps in what `execute` answered, or in words why there are none. */
export function appsOf(answer: unknown): ExecutorApp[] | string {
	const { isError, content, structuredContent } = (answer ?? {}) as Ran;
	if (isError) return content?.find(({ text }) => text)?.text?.slice(0, 500) ?? "";
	const execution = structuredContent?.execution;
	if (execution === undefined) return structuredContent?.status ?? "";
	if (!execution.ok) return execution.error?.message?.slice(0, 500) ?? "";
	return checkValue(ExecutorApps, execution.value) ?? (execution.value as ExecutorApp[]);
}
