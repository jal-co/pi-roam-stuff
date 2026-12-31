// What happened in a service, the newest first.
import { formatTime, type SessionId, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useLinks, useMe, useMessages, useTargetNames } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import type { Line, Outcome } from "../activity.ts";
import type { Connection } from "../contract.ts";
import { messages } from "../messages.ts";
import { toolWords } from "../own-cards.ts";
import { Button } from "../primitives.web.ts";
import type { ServiceId } from "../services.ts";
import { useWords } from "./drawn.tsx";
import { Rows, Titled } from "./parts.tsx";

const FIRST = 3;
const MORE = 25;
const RULE_TEXT = { allow: "ruleAllow", ask: "ruleAsk", never: "ruleNever" } as const;
const MADE = [
	"search_threads",
	"get_thread",
	"get_message",
	"list_labels",
	"list_drafts",
	"get_draft",
	"create_draft",
	"send_message",
	"search_files",
	"list_recent_files",
	"get_file_metadata",
	"read_file_content",
	"download_file_content",
	"list_shared_drives",
	"get_shared_drive_metadata",
] as const;

const SHORT = {
	asked: "outAsked",
	service: "outAsked",
	running: "outRunning",
	done: "outDone",
	failed: "outFailed",
	refused: "outRefused",
	declined: "outDeclined",
	unanswered: "outUnanswered",
	unclear: "outUnclear",
	changed: "outChanged",
} as const satisfies Record<Outcome, string>;

/** The last three, or all of them with where they happened and which rule decided. */
export function Activity({
	accounts,
	lines: all,
	service,
}: {
	readonly accounts: readonly Connection[];
	readonly lines: readonly Line[];
	readonly service: ServiceId;
}) {
	const { t } = useMessages(messages);
	const [whole, setWhole] = useState(false);
	const [most, setMost] = useState(MORE);
	const lines = useMemo(() => all.filter((line) => line.service === service), [all, service]);
	const shown = lines.slice(0, whole ? most : FIRST);
	const sessions = [...new Set(shown.flatMap(({ session }) => (session && whole ? [session as WorkspaceId] : [])))];
	const names = useTargetNames({ workspaces: sessions });
	return (
		<Titled
			end={
				lines.length > FIRST ? (
					<Button onClick={() => setWhole(!whole)} size="small" variant="ghost">
						{t(whole ? "showFewer" : "showAllLines")}
					</Button>
				) : undefined
			}
			title={t("latest")}
		>
			{lines.length === 0 ? (
				<p className="text-muted-foreground">{t("nothingYet")}</p>
			) : (
				<Rows>
					{shown.map((line) => (
						<ActivityLine
							account={accounts.find(({ account }) => account === line.account)?.name ?? ""}
							key={line.line}
							line={line}
							session={names.workspaces.get(line.session as WorkspaceId)?.name}
							whole={whole}
						/>
					))}
				</Rows>
			)}
			{whole && lines.length > most ? (
				<Button className="self-start" onClick={() => setMost(most + MORE)} size="small" variant="ghost">
					{t("showMore")}
				</Button>
			) : null}
		</Titled>
	);
}

function ActivityLine({
	account,
	line,
	session,
	whole,
}: {
	readonly account: string;
	readonly line: Line;
	readonly session: string | undefined;
	readonly whole: boolean;
}) {
	const { t } = useMessages(messages);
	const me = useMe();
	const links = useLinks();
	const words = useWords();
	const { at, by, id, kind, outcome, rule, service, tool, who } = line;
	// Nobody knows of a mail or a change that never got an end.
	const broken = (kind === "send" || kind === "write") && outcome === "running";
	const own = toolWords(service, tool);
	const made = MADE.find((one) => one === tool);
	const mine = who === "person" && me?.kind === "person" && me.person === id;
	const caller = who === "person" ? t(mine ? "you" : "person") : t(who === "server" ? "pi" : who);
	const why =
		by === "none"
			? t("noRule")
			: by === "pi"
				? undefined
				: by === "changed"
					? t("toolChanged")
					: by === "others"
						? t("notAlone")
						: t("because", t(RULE_TEXT[rule]));
	const today = new Date(at).toDateString() === new Date().toDateString();
	return (
		<li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3 py-2" data-outcome={outcome}>
			<span>{own ? words(own) : made ? t(made) : tool || t("notPossible")}</span>
			<span className="text-muted-foreground">
				{account ? `${account}, ` : null}
				{t(
					kind === "send" && outcome === "done"
						? "outSent"
						: kind === "write" && (broken || outcome === "unclear")
							? "outUnclearChange"
							: SHORT[broken ? "unclear" : outcome],
				)}
				{", "}
				<time dateTime={new Date(at).toISOString()}>
					{formatTime(at, today ? { timeStyle: "short" } : { dateStyle: "medium", timeStyle: "short" })}
				</time>
			</span>
			{whole ? (
				<span className="basis-full text-muted-foreground">
					{caller}
					{session ? (
						<>
							{", "}
							<a
								className="text-foreground underline underline-offset-2"
								href={links.href({ kind: "workspace", workspace: line.session as SessionId })}
							>
								{session}
							</a>
						</>
					) : null}
					{why ? `, ${why}` : null}
				</span>
			) : null}
		</li>
	);
}
