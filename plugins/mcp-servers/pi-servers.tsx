// The servers Pi is connected to itself, live.
import type { ThingListRow, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { type McpServerId, McpServerKind, type McpStatus } from "@earendil-works/pi-roam/v1/mcp";
import { type Held, type Hold, useAction, useLinks, useMessages, useMessageText } from "@earendil-works/pi-roam/v1/web";
import { isExecutor } from "./executor.ts";
import { ExecutorMark } from "./executor-mark.tsx";
import { RefreshCwIcon, SettingsIcon } from "./drawn/icons.js";
import { Button, ErrorLine } from "./primitives.web.ts";
import { McpIcon } from "./mcp-icon.tsx";
import { messages } from "./messages.ts";
import { searched } from "./search.ts";
import { ServerRow, type Tone } from "./server-row.tsx";

export const SERVER_READ = ["status", "tools"] as const;
type Server = typeof McpServerKind.contract;
export type ServerHold = Hold<Server, typeof SERVER_READ>;
export type PiServer = { readonly row: ThingListRow; readonly thing: McpServerId; readonly hold: ServerHold };

const TONE: Record<McpStatus["kind"], Tone> = { connected: "good", connecting: "none", signIn: "wait", failed: "bad" };

export function toolsOf({ hold }: PiServer) {
	return hold.kind === "ready" ? hold.held.data.tools : [];
}

export function PiServerRow({ pi, server, query }: { readonly pi: WorkspaceId; readonly server: PiServer; readonly query: string }) {
	const { t } = useMessages(messages);
	const { hold, row, thing } = server;
	const tools = toolsOf(server);
	const status = hold.kind === "ready" ? hold.held.data.status : undefined;
	return (
		<ServerRow
			facts={tools.length > 0 ? [t("tools", tools.length)] : []}
			found={searched(query, [row.name], tools)}
			id={row.name}
			mark={isExecutor(tools) ? <ExecutorMark /> : <McpIcon />}
			name={row.name}
			query={query}
			state={t(status?.kind ?? (hold.kind === "loading" ? "connecting" : "failed"))}
			tone={status ? TONE[status.kind] : hold.kind === "loading" ? "none" : "bad"}
		>
			{hold.kind === "ready" ? <Actions held={hold.held} pi={pi} thing={thing} /> : <ErrorLine text={hold.kind === "failed" ? hold.error : undefined} />}
		</ServerRow>
	);
}

function Actions({ held, pi, thing }: { readonly held: Held<Server, typeof SERVER_READ>; readonly pi: WorkspaceId; readonly thing: McpServerId }) {
	const { t } = useMessages(messages);
	const text = useMessageText();
	const links = useLinks();
	const configure = held.can.configure;
	const action = useAction(configure);
	const { status } = held.data;
	const problem = status.kind === "connected" ? null : status.problem;
	return (
		<>
			{problem ? <p className="break-words text-muted-foreground select-text">{[text(problem.message), problem.details].filter(Boolean).join(" ")}</p> : null}
			<div className="flex flex-wrap gap-2">
				<Button asChild size="small" variant="outline">
					<a data-mcp-settings="" href={links.href({ kind: "thing", workspace: pi, thing }, { kind: "settings" })}>
						<SettingsIcon />
						{t("settings")}
					</a>
				</Button>
				{configure ? (
					<Button data-mcp-reconnect="" disabled={action.pending} onClick={() => void action.run((ctx) => configure.reconnect(ctx))} size="small" variant="outline">
						<RefreshCwIcon />
						{t("reconnect")}
					</Button>
				) : null}
			</div>
			<ErrorLine text={action.error} />
		</>
	);
}
