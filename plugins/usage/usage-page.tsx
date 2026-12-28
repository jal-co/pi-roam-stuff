import { BACKGROUND_CONTEXT, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { type Held, useComponent, useHeld, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useRef, useState } from "react";
import { messages, UsageAdmin, type UsageReport, type UsageWindowDays } from "./contract.ts";
import { UsageMetricSlot, UsageWindowSlot } from "./contract.web.ts";
import { RefreshCwIcon } from "./drawn/icons.js";
import { Button, ErrorLine, Loading, Tabs } from "./primitives.web.ts";
import { Subscriptions } from "./pages.ts";
import { UsageReportView } from "./usage-report.tsx";

const STATUS_READ = ["status"] as const;

/** What was used, then what the plans allow. */
export function UsagePage() {
	const { t } = useMessages(messages);
	const Plans = useComponent(Subscriptions);
	return (
		<div data-ui="usage" data-usage-page="" style={{ display: "contents" }}>
			<div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-background font-sans text-sm text-foreground">
				<div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pt-6 pb-8">
					<h1 className="text-lg font-semibold">{t("title")}</h1>
					<Counted />
					{Plans ? <Plans /> : null}
				</div>
			</div>
		</div>
	);
}

function Counted() {
	const { t } = useMessages(messages);
	const hold = useHeld(UsageAdmin, {}, STATUS_READ);
	if (hold.kind === "ready") return <UsageOf held={hold.held} />;
	if (hold.kind === "loading") return <Loading>{t("loading")}</Loading>;
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	return <p className="text-muted-foreground">{t("noAccess")}</p>;
}

function UsageOf({ held }: { readonly held: Held<typeof UsageAdmin, typeof STATUS_READ> }) {
	const { t } = useMessages(messages);
	const [windowDays, setWindowDays] = usePageSlot(UsageWindowSlot);
	const [metric, setMetric] = usePageSlot(UsageMetricSlot);
	const [report, setReport] = useState<UsageReport>();
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string>();
	const running = useRef<AbortController>(undefined);
	const { revision } = held.data.status;

	const read = useCallback(
		(days: UsageWindowDays) => {
			running.current?.abort();
			const run = new AbortController();
			running.current = run;
			setLoading(true);
			setError(undefined);
			void held.plain
				.queryUsage({ windowDays: days }, withAbortSignal(run.signal, BACKGROUND_CONTEXT))
				.then(
					(next) => {
						if (!run.signal.aborted) setReport(next);
					},
					(failure: unknown) => {
						if (!run.signal.aborted) setError(failure instanceof Error ? failure.message : String(failure));
					},
				)
				.finally(() => {
					if (!run.signal.aborted) setLoading(false);
				});
		},
		[held.plain],
	);

	useEffect(() => {
		void revision;
		read(windowDays);
		return () => running.current?.abort();
	}, [read, revision, windowDays]);

	return (
		<section aria-busy={loading} aria-label={t("countedTitle")} className="flex flex-col gap-4" data-usage-counted="">
			<header className="flex flex-wrap items-center gap-2">
				<h2 className="me-auto text-base max-sm:basis-full font-medium">{t("countedTitle")}</h2>
				<Tabs.Root onValueChange={(next: string) => setMetric(next === "cost" ? "cost" : "tokens")} value={metric}>
					<Tabs.List aria-label={t("metricLabel")}>
						<Tabs.Trigger data-usage-metric="tokens" value="tokens">
							{t("tokensTitle")}
						</Tabs.Trigger>
						<Tabs.Trigger data-usage-metric="cost" value="cost">
							{t("costTitle")}
						</Tabs.Trigger>
					</Tabs.List>
				</Tabs.Root>
				<Tabs.Root onValueChange={(next: string) => setWindowDays(next === "30" ? 30 : 7)} value={`${windowDays}`}>
					<Tabs.List aria-label={t("windowLabel")}>
						<Tabs.Trigger data-usage-window="7" value="7">
							{t("window7d")}
						</Tabs.Trigger>
						<Tabs.Trigger data-usage-window="30" value="30">
							{t("window30d")}
						</Tabs.Trigger>
					</Tabs.List>
				</Tabs.Root>
				<Button
					aria-label={t("refresh")}
					data-usage-refresh=""
					onClick={() => read(windowDays)}
					iconOnly size="small"
					title={t("refresh")}
					variant="ghost"
				>
					<RefreshCwIcon />
				</Button>
			</header>
			<ErrorLine text={error} />
			{report ? <UsageReportView metric={metric} report={report} /> : loading ? <Loading>{t("loading")}</Loading> : null}
		</section>
	);
}
