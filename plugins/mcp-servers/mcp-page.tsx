import { compareNames, idOf, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import { useHeldEach, useMe, useMessages, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import { isExecutor } from "./executor.ts";
import { ExecutorSection } from "./executor-apps.tsx";
import { ErrorLine, InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput, Loading, SearchIcon, XIcon } from "./kit/kit.js";
import { messages } from "./messages.ts";
import { PiServerRow, SERVER_READ, toolsOf } from "./pi-servers.tsx";
import { searched } from "./search.ts";
import { Rows } from "./server-row.tsx";

/** The servers Pi is connected to, then what is behind each Executor among them. */
export function McpPage() {
	const { t } = useMessages(messages);
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	return (
		<div data-mcp-page="" data-ui="kit" style={{ display: "contents" }}>
			<div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-background font-sans text-sm text-foreground">
				<div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pt-6 pb-8">
					{pi.kind === "ready" ? (
						<Servers pi={pi.held.data.info.workspace} />
					) : (
						<>
							<h1 className="text-lg font-semibold">{t("title")}</h1>
							{pi.kind === "loading" ? <Loading>{t("loading")}</Loading> : pi.kind === "failed" ? <ErrorLine text={pi.error} /> : <p className="text-muted-foreground">{t("noAccess")}</p>}
						</>
					)}
				</div>
			</div>
		</div>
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
				: [...list.rows].sort(compareNames).flatMap((row) => {
						const thing = idOf(McpServerKind, row);
						return thing === undefined ? [] : [{ row, thing }];
					}),
		[list],
	);
	const params = useMemo(() => rows.map(({ thing }) => ({ workspace: pi, thing })), [rows, pi]);
	const holds = useHeldEach(McpServerKind.contract, params, SERVER_READ);
	const servers = rows.map((each, index) => ({ ...each, hold: holds[index] ?? ({ kind: "loading" } as const) }));
	const shown = servers.filter((server) => searched(query, [server.row.name], toolsOf(server)).shown);
	const owner = me?.kind === "person" && me.owner;
	const executors = owner ? servers.filter((server) => isExecutor(toolsOf(server))) : [];
	return (
		<>
			<header className="flex flex-wrap items-center gap-3">
				<h1 className="me-auto text-lg font-semibold">{t("title")}</h1>
				<InputGroup className="sm:w-72">
					<InputGroupAddon>
						<SearchIcon />
					</InputGroupAddon>
					<InputGroupInput aria-label={t("search")} className="max-sm:text-base" data-mcp-search="" onChange={(event) => setTyped(event.target.value)} placeholder={t("search")} value={typed} />
					{typed === "" ? null : (
						<InputGroupAddon align="inline-end">
							<InputGroupButton aria-label={t("clear")} data-mcp-clear="" onClick={() => setTyped("")} size="icon-xs">
								<XIcon />
							</InputGroupButton>
						</InputGroupAddon>
					)}
				</InputGroup>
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
				<div className="flex flex-col gap-8">
					{shown.length > 0 ? (
						<section aria-label={t("inPi")} className="flex flex-col gap-3" data-mcp-pi="">
							<h2 className="flex min-h-8 items-center text-base font-medium">{t("inPi")}</h2>
							<Rows>
								{shown.map((server) => (
									<PiServerRow key={server.thing} pi={pi} query={query} server={server} />
								))}
							</Rows>
						</section>
					) : null}
					{executors.map(({ row, thing }) => (
						<ExecutorSection key={thing} name={row.name} query={query} server={thing} workspace={pi} />
					))}
					{query === "" ? null : <p className="hidden text-muted-foreground only:block" role="status">{t("noMatch", query)}</p>}
				</div>
			)}
		</>
	);
}
