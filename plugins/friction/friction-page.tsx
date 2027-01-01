// What keeps getting in the way, the most widespread first, each with its examples, and what was decided about it.
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { type Held, useAction, useComponent, useHeld, useLinks, useMessages, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { type Example, Log, type Problem, type Status, WAITING } from "./contract.ts";
import { FixButton } from "./contract.web.ts";
import { ChevronRightIcon } from "./drawn/icons.js";
import { messages } from "./messages.ts";
import { Alert, Badge, Button, Collapsible, Empty, ErrorLine, Loading, Tabs } from "./primitives.web.ts";
import { useNow } from "./use-now.ts";

const READ = ["problems", "unchecked"] as const;
const INFO = ["info"] as const;
const IN_CODING = { kind: "app", app: CodingApp } as const;
type LogHeld = Held<typeof Log, typeof READ>;

export function FrictionPage() {
	const { t } = useMessages(messages);
	const hold = useHeld(Log, {}, READ);
	return (
		<div data-friction-page="" data-ui="friction" style={{ display: "contents" }}>
			<div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-background font-sans text-sm text-foreground">
				<div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pt-6 pb-8">
					<h1 className="text-lg font-semibold">{t("title")}</h1>
					{hold.kind === "ready" ? (
						<Problems log={hold.held} />
					) : hold.kind === "loading" ? (
						<Loading>{t("loading")}</Loading>
					) : hold.kind === "failed" ? (
						<ErrorLine text={hold.error} />
					) : (
						<p className="text-muted-foreground">{t("noAccess")}</p>
					)}
				</div>
			</div>
		</div>
	);
}

function Problems({ log }: { readonly log: LogHeld }) {
	const { t } = useMessages(messages);
	const { problems, unchecked } = log.data;
	const [tab, setTab] = useState<"open" | "settled">("open");
	const open = problems.filter(({ status }) => status === "open");
	const settled = problems.filter(({ status }) => status !== "open");
	return (
		<>
			{unchecked === null ? null : (
				<Alert.Root tone="warning">
					<Alert.Title>{t("unchecked")}</Alert.Title>
					<Alert.Description>{unchecked}</Alert.Description>
				</Alert.Root>
			)}
			<Tabs.Root onValueChange={(next: string) => setTab(next === "settled" ? "settled" : "open")} value={tab}>
				<Tabs.List aria-label={t("title")}>
					<Tabs.Trigger value="open">{t("openTab")}</Tabs.Trigger>
					<Tabs.Trigger value="settled">{t("settledTab")}</Tabs.Trigger>
				</Tabs.List>
				<Tabs.Content className="pt-3" value="open">
					{open.length > 0 ? (
						<List log={log} problems={open} />
					) : (
						<Empty.Root>
							<Empty.Title>{t("emptyTitle")}</Empty.Title>
							<Empty.Description>{t("emptyNote")}</Empty.Description>
						</Empty.Root>
					)}
				</Tabs.Content>
				<Tabs.Content className="pt-3" value="settled">
					{settled.length > 0 ? (
						<List log={log} problems={settled} />
					) : (
						<Empty.Root>
							<Empty.Description>{t("noneSettled")}</Empty.Description>
						</Empty.Root>
					)}
				</Tabs.Content>
			</Tabs.Root>
		</>
	);
}

function List({ log, problems }: { readonly log: LogHeld; readonly problems: readonly Problem[] }) {
	return (
		<ul className="m-0 flex list-none flex-col divide-y p-0">
			{problems.map((problem) => (
				<Row key={problem.id} log={log} problem={problem} />
			))}
		</ul>
	);
}

/** A problem in words. */
function useWords({ kind, subject }: Problem): string {
	const { t } = useMessages(messages);
	switch (kind) {
		case "blocked":
			return t("blocked", subject);
		case "hung":
			return subject === WAITING ? t("hungWaiting") : t("hung");
		case "missing-command":
			return t("missingCommand", subject);
		case "missing-tool":
			return t("missingTool", subject);
		case "wrong-arguments":
			return t("wrongArguments", subject);
		case "missing-file":
			return t("missingFile", subject);
		case "same-failure":
			return t("sameFailure", subject);
		default:
			return subject;
	}
}

function Row({ log, problem }: { readonly log: LogHeld; readonly problem: Problem }) {
	const { t } = useMessages(messages);
	const Fix = useComponent(FixButton);
	const action = useAction();
	const now = useNow();
	const [opened, setOpened] = useState(false);
	const { id, times, chats, lastAt, status, since } = problem;
	const title = useWords(problem);
	const often = t("often", times, chats);
	const row = useRef<HTMLLIElement>(null);
	/** The row goes to the other tab; the focus goes on to the one after it. */
	const settle = async (to: Status) => {
		const near = row.current?.nextElementSibling ?? row.current?.previousElementSibling;
		const result = await action.run((ctx) => log.plain.settle({ id, status: to }, ctx));
		if (result.kind === "done") (near?.querySelector("button") ?? document.querySelector<HTMLElement>("[data-friction-page] [role=tab]"))?.focus({ preventScroll: true });
	};
	return (
		<li className="py-1" data-friction-problem={id} ref={row}>
			<Collapsible.Root onOpenChange={setOpened} open={opened}>
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<Collapsible.Trigger asChild>
						<button className="group flex min-h-12 min-w-0 flex-1 basis-64 cursor-pointer items-center gap-2 py-1 text-start" type="button">
							<ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" />
							<span className="min-w-0 flex-1">
								<span className="block font-medium break-words">{title}</span>
								<span className="block text-muted-foreground tabular-nums">
									{often}, {ago(lastAt, now)}
								</span>
							</span>
						</button>
					</Collapsible.Trigger>
					<div className="ms-auto flex shrink-0 items-center gap-2">
						<ErrorLine text={action.error} />
						{status === "open" ? (
							<>
								{Fix === undefined ? null : (
									<Fix
										onSent={() => void settle("queued")}
										text={async (ctx) => t("fixText", title, often, (await log.plain.examples({ id }, ctx))[0]?.detail ?? "")}
									/>
								)}
								<Button disabled={action.pending} onClick={() => void settle("dismissed")} size="small" variant="ghost">
									{t("dismiss")}
								</Button>
							</>
						) : (
							<>
								{since === 0 ? null : <Badge tone={status === "queued" ? "warning" : "neutral"}>{t("since", since)}</Badge>}
								<Badge variant="outline">{t(status === "queued" ? "queued" : "dismissed")}</Badge>
								<Button disabled={action.pending} onClick={() => void settle("open")} size="small" variant="ghost">
									{t("back")}
								</Button>
							</>
						)}
					</div>
				</div>
				<Collapsible.Content>{opened ? <Examples id={id} log={log} times={times} /> : null}</Collapsible.Content>
			</Collapsible.Root>
		</li>
	);
}

/** The newest times it came up, read again as it comes up again. */
function Examples({ log, id, times }: { readonly log: LogHeld; readonly id: string; readonly times: number }) {
	const { t } = useMessages(messages);
	const { run, error } = useAction();
	const [examples, setExamples] = useState<readonly Example[]>();
	const { plain } = log;
	useEffect(() => {
		void times;
		void run((ctx) => plain.examples({ id }, ctx)).then((result) => {
			if (result.kind === "done") setExamples(result.value);
		});
	}, [plain, id, times, run]);
	if (error !== undefined) return <ErrorLine text={error} />;
	if (examples === undefined) return <Loading>{t("loading")}</Loading>;
	return (
		<ul aria-label={t("examples")} className="m-0 flex list-none flex-col gap-3 ps-6 pt-1 pb-4">
			{examples.map((example) => (
				<li className="min-w-0" key={`${example.session} ${example.at}`}>
					<ChatLink session={example.session} />
					{example.detail === "" ? null : <p className="m-0 line-clamp-6 text-muted-foreground break-words select-text">{example.detail}</p>}
				</li>
			))}
		</ul>
	);
}

/** The chat it came up in, by its name. */
function ChatLink({ session }: { readonly session: string }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const workspace = session as WorkspaceId;
	const chat = useWorkspace(workspace, INFO);
	return (
		<Button asChild className="-ms-2.5 max-w-full" size="small" variant="link">
			<a className="truncate" href={links.href({ kind: "workspace", workspace }, IN_CODING)}>
				{chat.kind === "ready" ? chat.held.data.info.name : t("openChat")}
			</a>
		</Button>
	);
}

const UNITS = [
	["day", 86_400_000],
	["hour", 3_600_000],
	["minute", 60_000],
] as const;

function ago(at: number, now: number): string {
	const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
	for (const [unit, length] of UNITS) if (now - at >= length) return relative.format(-Math.floor((now - at) / length), unit);
	return relative.format(0, "minute");
}
