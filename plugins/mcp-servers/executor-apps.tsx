// The apps behind an Executor, as it last told them.
import { BACKGROUND_CONTEXT, withAbortSignal, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { McpServerId } from "@earendil-works/pi-roam/v1/mcp";
import { useErrorText, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./app-mark.module.css";
import { type AccountStatus, type ExecutorApp, ExecutorReader } from "./contract.ts";
import { cn } from "./cn.ts";
import { RefreshCwIcon } from "./drawn/icons.js";
import { useNow } from "./use-now.ts";
import { Button } from "./primitives.web.ts";
import { McpIcon } from "./mcp-icon.tsx";
import { messages } from "./messages.ts";
import { searched } from "./search.ts";
import { ServerRow, type Tone } from "./server-row.tsx";
import { ago } from "./time.ts";

const NOTHING = [] as const;
type Read = { readonly readAt: number; readonly apps: readonly ExecutorApp[] };

/** The apps behind the Executors among Pi's servers, and how to ask for them again. None: `refresh` is `undefined`. */
export function useExecutorApps(workspace: WorkspaceId, executors: readonly McpServerId[]) {
	const { t } = useMessages(messages);
	const errorText = useErrorText();
	const hold = useHeld(ExecutorReader, executors.length > 0 ? {} : undefined, NOTHING);
	const reader = hold.kind === "ready" ? hold.held.plain : undefined;
	const [read, setRead] = useState<ReadonlyMap<McpServerId, Read>>(new Map());
	const [asking, setAsking] = useState(false);
	const [error, setError] = useState<string>();
	const running = useRef<AbortController>(undefined);
	const ids = executors.join(" ");
	const ask = useCallback(
		async (fresh: boolean) => {
			running.current?.abort();
			if (reader === undefined || ids === "") return;
			const run = new AbortController();
			running.current = run;
			setAsking(true);
			setError(undefined);
			await Promise.all(
				(ids.split(" ") as McpServerId[]).map(async (server) => {
					try {
						const answer = await reader.read({ workspace, server, fresh }, withAbortSignal(run.signal, BACKGROUND_CONTEXT));
						if (run.signal.aborted) return;
						if (answer.kind === "read") setRead((last) => new Map(last).set(server, answer));
						else setError([t("notRead"), answer.detail].filter(Boolean).join(" "));
					} catch (failure) {
						if (!run.signal.aborted) setError(errorText(failure));
					}
				}),
			);
			if (!run.signal.aborted) setAsking(false);
		},
		[reader, workspace, ids, t, errorText],
	);
	useEffect(() => {
		void ask(false);
		return () => running.current?.abort();
	}, [ask]);
	const reads = executors.flatMap((server) => read.get(server) ?? []);
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? (hold.why ?? t("notRead")) : undefined;
	return {
		apps: reads.flatMap(({ apps }) => apps),
		readAt: reads.length > 0 ? Math.min(...reads.map(({ readAt }) => readAt)) : undefined,
		asking: executors.length > 0 && (asking || hold.kind === "loading"),
		error: executors.length > 0 ? (error ?? refused) : undefined,
		refresh: executors.length > 0 ? () => void ask(true) : undefined,
	};
}

/** When Executor was last asked, and a button that asks it again. */
export function ExecutorRefresh({ readAt, asking, refresh }: { readonly readAt: number | undefined; readonly asking: boolean; readonly refresh: () => void }) {
	const { t } = useMessages(messages);
	const now = useNow();
	return (
		<div className="flex items-center gap-2">
			{readAt === undefined ? null : <span className="text-muted-foreground">{t("checked", ago(readAt, now))}</span>}
			<Button aria-label={t("refresh")} className="text-muted-foreground" data-mcp-refresh="" disabled={asking} onClick={refresh} iconOnly size="small" title={t("refresh")} variant="ghost">
				<RefreshCwIcon className={cn(asking && "animate-spin motion-reduce:animate-none")} />
			</Button>
		</div>
	);
}

export const appFound = (app: ExecutorApp, query: string) => searched(query, [app.name, app.slug, "via Executor", ...app.accounts.map(({ label }) => label)], app.tools ?? []);

const TONE: Record<AccountStatus, Tone> = {
	credentials_rejected: "wait",
	forbidden: "bad",
	upstream_unavailable: "bad",
	check_failed: "bad",
	healthy: "good",
	unchecked: "none",
};

/** What stands out about an app: a missing account, then the worst of those it has, then its tools. */
function standingOf(app: ExecutorApp): { readonly tone: Tone; readonly state: AccountStatus | "needsAccount" | "notListed" | "someListed" } {
	if (app.needsAccount) return { tone: "wait", state: "needsAccount" };
	const statuses = app.accounts.map(({ status }) => status);
	const worst = statuses.find((status) => TONE[status] === "bad" || TONE[status] === "wait");
	if (worst) return { tone: TONE[worst], state: worst };
	if (app.tools === null) return { tone: "bad", state: "notListed" };
	if (app.unlisted.length > 0) return { tone: "wait", state: "someListed" };
	const state = statuses.includes("healthy") ? "healthy" : "unchecked";
	return { tone: TONE[state], state };
}

export function AppRow({ app, query }: { readonly app: ExecutorApp; readonly query: string }) {
	const { t } = useMessages(messages);
	const now = useNow();
	const { tone, state } = standingOf(app);
	const { calls, tools } = app;
	return (
		<ServerRow
			detail={t("via", app.accounts.map(({ label }) => label).filter((label) => label !== app.name).join(", "))}
			facts={[...(calls ? [t("calls", calls.count, calls.capped)] : []), ...(tools?.length ? [t("tools", tools.length)] : [])]}
			found={appFound(app, query)}
			id={app.slug}
			mark={<AppMark app={app} />}
			name={app.name}
			query={query}
			state={t(state)}
			tone={tone}
		>
			{calls?.last ? <p className="text-muted-foreground">{t("lastCall", ago(Date.parse(calls.last), now))}</p> : null}
			{app.unlisted.length > 0 ? <p className="text-muted-foreground">{t("unlisted", app.unlisted.join(", "))}</p> : null}
			{tone === "good" || tone === "none" ? null : <p className="text-muted-foreground">{t("fixInExecutor")}</p>}
		</ServerRow>
	);
}

/** Its logo for the theme shown, or one drawn for any. */
function AppMark({ app: { icons } }: { readonly app: ExecutorApp }) {
	const light = icons.find(({ theme }) => theme !== "dark") ?? icons[0];
	const dark = icons.find(({ theme }) => theme === "dark") ?? light;
	if (light === undefined || dark === undefined) return <McpIcon />;
	return (
		<>
			<img alt="" className={cn("size-5 object-contain", styles.light)} src={light.src} />
			<img alt="" className={cn("size-5 object-contain", styles.dark)} src={dark.src} />
		</>
	);
}
