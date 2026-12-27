// The apps behind an Executor, as it last told them.
import { BACKGROUND_CONTEXT, withAbortSignal, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { McpServerId } from "@earendil-works/pi-roam/v1/mcp";
import { useErrorText, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./app-mark.module.css";
import { type AccountStatus, type ExecutorApp, ExecutorReader } from "./contract.ts";
import { Button, cn, ErrorLine, Loading, RefreshCwIcon, ServerIcon, useNow } from "./kit/kit.js";
import { messages } from "./messages.ts";
import { searched } from "./search.ts";
import { Rows, ServerRow, type Tone } from "./server-row.tsx";
import { ago } from "./time.ts";

const NOTHING = [] as const;
type Apps = { readonly readAt: number; readonly apps: readonly ExecutorApp[] };

export function useExecutor(workspace: WorkspaceId, server: McpServerId) {
	const { t } = useMessages(messages);
	const errorText = useErrorText();
	const hold = useHeld(ExecutorReader, {}, NOTHING);
	const reader = hold.kind === "ready" ? hold.held.plain : undefined;
	const [read, setRead] = useState<Apps>();
	const [asking, setAsking] = useState(false);
	const [error, setError] = useState<string>();
	const running = useRef<AbortController>(undefined);
	const ask = useCallback(
		(fresh: boolean) => {
			if (reader === undefined) return;
			running.current?.abort();
			const run = new AbortController();
			running.current = run;
			setAsking(true);
			setError(undefined);
			void reader
				.read({ workspace, server, fresh }, withAbortSignal(run.signal, BACKGROUND_CONTEXT))
				.then(
					(answer) => {
						if (run.signal.aborted) return;
						if (answer.kind === "read") setRead(answer);
						else setError([t("notRead"), answer.detail].filter(Boolean).join(" "));
					},
					(failure: unknown) => {
						if (!run.signal.aborted) setError(errorText(failure));
					},
				)
				.finally(() => {
					if (!run.signal.aborted) setAsking(false);
				});
		},
		[reader, workspace, server, t, errorText],
	);
	useEffect(() => {
		ask(false);
		return () => running.current?.abort();
	}, [ask]);
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? (hold.why ?? t("notRead")) : undefined;
	return { read, asking: asking || hold.kind === "loading", error: error ?? refused, refresh: () => ask(true) };
}

export function ExecutorSection({ name, workspace, server, query }: { readonly name: string; readonly workspace: WorkspaceId; readonly server: McpServerId; readonly query: string }) {
	const { t } = useMessages(messages);
	const { read, asking, error, refresh } = useExecutor(workspace, server);
	const now = useNow();
	const apps = read?.apps.toSorted((a, b) => a.name.localeCompare(b.name)).filter((app) => appFound(app, query).shown);
	if (query !== "" && apps?.length === 0) return null;
	return (
		<section aria-busy={asking} aria-label={t("through", name)} className="flex flex-col gap-3" data-mcp-executor="">
			<header className="flex min-h-8 flex-wrap items-center gap-2">
				<h2 className="me-auto min-w-0 break-words text-base font-medium">{t("through", name)}</h2>
				<div className="flex items-center gap-2">
					{read ? <span className="text-muted-foreground">{t("checked", ago(read.readAt, now))}</span> : null}
					<Button aria-label={t("refresh")} className="text-muted-foreground" data-mcp-refresh="" disabled={asking} onClick={refresh} size="icon-sm" title={t("refresh")} variant="ghost">
						<RefreshCwIcon className={cn(asking && "animate-spin motion-reduce:animate-none")} />
					</Button>
				</div>
			</header>
			<ErrorLine text={error} />
			{apps === undefined ? (
				asking ? <Loading>{t("loadingApps")}</Loading> : null
			) : apps.length === 0 ? (
				<p className="text-muted-foreground">{t("noApps")}</p>
			) : (
				<Rows>
					{apps.map((app) => (
						<AppRow app={app} key={app.id} now={now} query={query} />
					))}
				</Rows>
			)}
		</section>
	);
}

const appFound = (app: ExecutorApp, query: string) => searched(query, [app.name, app.slug, ...app.accounts.map(({ label }) => label)], app.tools ?? []);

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

function AppRow({ app, now, query }: { readonly app: ExecutorApp; readonly now: number; readonly query: string }) {
	const { t } = useMessages(messages);
	const { tone, state } = standingOf(app);
	const { calls, tools } = app;
	return (
		<ServerRow
			detail={app.accounts.map(({ label }) => label).join(", ")}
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
	if (light === undefined || dark === undefined) return <ServerIcon className="size-4" />;
	return (
		<>
			<img alt="" className={cn("size-5 object-contain", styles.light)} src={light.src} />
			<img alt="" className={cn("size-5 object-contain", styles.dark)} src={dark.src} />
		</>
	);
}
