import { idOf, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import { useHeldEach, useMe, useMessages, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { Fragment, useMemo, useState } from "react";
import { isExecutor } from "./executor.ts";
import { AppRow, appFound, ExecutorRefresh, useExecutorApps } from "./executor-apps.tsx";
import { SearchIcon, XIcon } from "./drawn/icons.js";
import { Button, ErrorLine, Input, InputGroup, Loading } from "./primitives.web.ts";
import { McpIcon } from "./mcp-icon.tsx";
import { messages } from "./messages.ts";
import { PiServerRow, SERVER_READ, toolsOf } from "./pi-servers.tsx";
import { searched } from "./search.ts";
import { Rows } from "./server-row.tsx";

/** The servers Pi is connected to and the apps behind each Executor among them, in one list. */
export function McpPage() {
	const { t } = useMessages(messages);
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	return (
		<div data-mcp-page="" data-ui="mcp" style={{ display: "contents" }}>
			<div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-background font-sans text-sm text-foreground">
				<div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pt-6 pb-8">
					{pi.kind === "ready" ? (
						<Servers pi={pi.held.data.info.workspace} />
					) : (
						<>
							<Title />
							{pi.kind === "loading" ? <Loading>{t("loading")}</Loading> : pi.kind === "failed" ? <ErrorLine text={pi.error} /> : <p className="text-muted-foreground">{t("noAccess")}</p>}
						</>
					)}
				</div>
			</div>
		</div>
	);
}

function Title() {
	const { t } = useMessages(messages);
	return (
		<h1 className="me-auto flex items-center gap-2 text-lg font-semibold">
			<McpIcon size={20} />
			{t("title")}
		</h1>
	);
}

function Servers({ pi }: { readonly pi: WorkspaceId }) {
	const { t } = useMessages(messages);
	const me = useMe();
	const [typed, setTyped] = useState("");
	const query = typed.trim();
	const list = useThings(pi, { kind: McpServerKind });
	const rows = useMemo(
		() =>
			list.kind !== "ready"
				? []
				: list.rows.flatMap((row) => {
						const thing = idOf(McpServerKind, row);
						return thing === undefined ? [] : [{ row, thing }];
					}),
		[list],
	);
	const params = useMemo(() => rows.map(({ thing }) => ({ workspace: pi, thing })), [rows, pi]);
	const holds = useHeldEach(McpServerKind.contract, params, SERVER_READ);
	const servers = rows.map((each, index) => ({ ...each, hold: holds[index] ?? ({ kind: "loading" } as const) }));
	const owner = me?.kind === "person" && me.owner;
	const { apps, readAt, asking, error, refresh } = useExecutorApps(pi, owner ? servers.filter((server) => isExecutor(toolsOf(server))).map(({ thing }) => thing) : []);
	const shown = [
		...servers.filter((server) => searched(query, [server.row.name], toolsOf(server)).shown).map((server) => ({ name: server.row.name, key: server.thing as string, row: <PiServerRow pi={pi} query={query} server={server} /> })),
		...apps.filter((app) => appFound(app, query).shown).map((app) => ({ name: app.name, key: app.id, row: <AppRow app={app} query={query} /> })),
	].sort((a, b) => a.name.localeCompare(b.name));
	return (
		<>
			<header className="flex flex-wrap items-center gap-3">
				<Title />
				{refresh ? <ExecutorRefresh asking={asking} readAt={readAt} refresh={refresh} /> : null}
				<InputGroup.Root className="sm:w-72">
					<InputGroup.Addon>
						<SearchIcon />
					</InputGroup.Addon>
					<Input aria-label={t("search")} className="max-sm:text-base" data-mcp-search="" onChange={(event) => setTyped(event.target.value)} placeholder={t("search")} value={typed} />
					{typed === "" ? null : (
						<InputGroup.Addon align="end">
							<Button variant="ghost" aria-label={t("clear")} data-mcp-clear="" onClick={() => setTyped("")} iconOnly size="tiny">
								<XIcon />
							</Button>
						</InputGroup.Addon>
					)}
				</InputGroup.Root>
			</header>
			{list.kind === "loading" ? (
				<Loading>{t("loading")}</Loading>
			) : list.kind === "failed" ? (
				<ErrorLine text={list.error} />
			) : list.kind === "unavailable" ? (
				<p className="text-muted-foreground">{t("noAccess")}</p>
			) : servers.length === 0 ? (
				<div data-mcp-empty="">
					<p className="font-medium">{t("empty")}</p>
					<p className="text-muted-foreground">{t("emptyNote")}</p>
				</div>
			) : (
				<div aria-busy={asking} className="flex flex-col gap-3" data-mcp-list="">
					<ErrorLine text={error} />
					{shown.length > 0 ? (
						<Rows>
							{shown.map(({ key, row }) => (
								<Fragment key={key}>{row}</Fragment>
							))}
						</Rows>
					) : asking ? null : (
						<p className="text-muted-foreground" role="status">{t("noMatch", query)}</p>
					)}
					{asking && readAt === undefined ? <Loading>{t("loadingApps")}</Loading> : null}
				</div>
			)}
		</>
	);
}
